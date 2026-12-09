import { OrderRepository } from "../../infrastructure/database/repositories/OrderRepository";
import { IOrder } from "../../domain/entities/OrderEntity";
import { OrderStatus } from "../../domain/enums/OrderStatus";
import { ServiceRequestStatus } from "../../../service-request/domain/enums/ServiceRequestStatus";
import { IServiceRequestRepository } from "../../../service-request/domain/repositories/IServiceRequestRepository";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { OrderStatusEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { extractEntityId, publishOrderSync, resolveProviderUserId } from "../utils/orderActorHelpers";

export class CustomerEstimateDecisionUseCase {
    constructor(
        private orderRepository: OrderRepository,
        private serviceRequestRepository?: IServiceRequestRepository,
        private readonly eventBus?: IEventBus
    ) { }

    async execute(data: {
        orderId: string;
        customerId: string;
        action: 'APPROVE' | 'DECLINE';
        rejectionReason?: string;
    }): Promise<IOrder> {
        const order = await this.orderRepository.findById(data.orderId);
        if (!order) throw new AppError("Order not found", HttpStatus.NOT_FOUND);

        const orderCustomerId = (order.customerId as any)?._id?.toString() || order.customerId?.toString();
        if (orderCustomerId !== data.customerId) {
            throw new AppError("Unauthorized: Only the customer who placed the order can approve or decline the estimate", HttpStatus.FORBIDDEN);
        }

        if (order.status !== OrderStatus.ESTIMATE_PENDING_APPROVAL) {
            throw new AppError("Order is not awaiting estimate approval", HttpStatus.BAD_REQUEST);
        }

        if (!order.repairEstimate) {
            throw new AppError("No repair estimate found for this order", HttpStatus.BAD_REQUEST);
        }

        const now = new Date();
        const requestId = extractEntityId(order.requestId);
        const providerUserId = await resolveProviderUserId(order.providerId);

        if (data.action === 'APPROVE') {
            const existingCharges = order.charges;
            const updated = await this.orderRepository.update(data.orderId, {
                status: OrderStatus.REPAIR_IN_PROGRESS,
                repairEstimate: {
                    ...order.repairEstimate,
                    status: 'APPROVED',
                    decidedAt: now
                },
                ...(existingCharges
                    ? {
                        charges: {
                            ...existingCharges,
                            diagnostic: {
                                ...existingCharges.diagnostic,
                                status: 'NOT_REQUIRED',
                            },
                        },
                    }
                    : {}),
            });
            if (!updated) throw new AppError("Failed to approve estimate", HttpStatus.INTERNAL_SERVER_ERROR);

            if (requestId && this.serviceRequestRepository) {
                try {
                    await this.serviceRequestRepository.update(requestId, {
                        status: ServiceRequestStatus.IN_PROGRESS
                    });
                } catch (e) {
                    
                }
            }

            if (providerUserId) {
                this.eventBus?.publish<OrderStatusEvent>(
                    EVENT_TYPES.ORDER_STATUS_EVENT,
                    {
                        userId: providerUserId,
                        recipientRole: UserRole.PROVIDER,
                        status: "Estimate approved",
                        orderNumber: updated.orderNumber,
                        title: "Repair estimate approved",
                        message: `Customer approved your repair estimate for order #${updated.orderNumber}.`,
                        data: { orderId: updated.id, orderNumber: updated.orderNumber },
                    }
                );
            }

            await publishOrderSync(this.eventBus, updated, "UPDATED", ServiceRequestStatus.IN_PROGRESS);

            return updated;
        } else {
            const diagnosticPerformed = Boolean(order.charges?.diagnostic?.performed);
            const diagnosticFee = Number(order.charges?.diagnostic?.fee || 0);
            const requiresDiagnosticPayment = diagnosticPerformed && diagnosticFee > 0;

            const existingTravel = order.charges?.travel ?? {
                applicable: false,
                amount: 0,
                paymentStatus: "NOT_REQUIRED" as const,
            };

            if (requiresDiagnosticPayment) {
                const updated = await this.orderRepository.update(data.orderId, {
                    status: OrderStatus.DIAGNOSTIC_FEE_PENDING,
                    repairEstimate: {
                        ...order.repairEstimate,
                        status: 'REJECTED',
                        rejectionReason: data.rejectionReason || "Customer declined estimate",
                        decidedAt: now
                    },
                    charges: {
                        travel: existingTravel,
                        diagnostic: {
                            ...(order.charges!.diagnostic),
                            performed: true,
                            fee: diagnosticFee,
                            status: 'PENDING',
                        },
                    },
                });
                if (!updated) throw new AppError("Failed to decline estimate", HttpStatus.INTERNAL_SERVER_ERROR);

                const customerUserId = extractEntityId(updated.customerId);
                if (customerUserId) {
                    this.eventBus?.publish<OrderStatusEvent>(
                        EVENT_TYPES.ORDER_STATUS_EVENT,
                        {
                            userId: customerUserId,
                            recipientRole: UserRole.USER,
                            status: "Diagnostic fee pending",
                            orderNumber: updated.orderNumber,
                            title: "Diagnostic fee payment required",
                            message: `You declined the repair estimate for order #${updated.orderNumber}. Please pay the diagnostic fee of ₹${diagnosticFee} to close the order.`,
                            data: { orderId: updated.id, orderNumber: updated.orderNumber, diagnosticFee },
                        }
                    );
                }

                if (providerUserId) {
                    this.eventBus?.publish<OrderStatusEvent>(
                        EVENT_TYPES.ORDER_STATUS_EVENT,
                        {
                            userId: providerUserId,
                            recipientRole: UserRole.PROVIDER,
                            status: "Diagnostic fee pending",
                            orderNumber: updated.orderNumber,
                            title: "Estimate declined — diagnostic fee pending",
                            message: `Customer declined the repair estimate for order #${updated.orderNumber}. Awaiting ₹${diagnosticFee} diagnostic fee payment.`,
                            data: { orderId: updated.id, orderNumber: updated.orderNumber, diagnosticFee },
                        }
                    );
                }

                await publishOrderSync(this.eventBus, updated, "UPDATED");

                return updated;
            }

            // Scenario C: Inspection only (no diagnosis performed or fee === 0)
            const updated = await this.orderRepository.update(data.orderId, {
                status: OrderStatus.CLOSED_WITHOUT_REPAIR,
                repairEstimate: {
                    ...order.repairEstimate,
                    status: 'REJECTED',
                    rejectionReason: data.rejectionReason || "Customer declined estimate",
                    decidedAt: now
                },
                ...(order.charges
                    ? {
                          charges: {
                              travel: existingTravel,
                              diagnostic: {
                                  ...order.charges.diagnostic,
                                  performed: false,
                                  fee: 0,
                                  status: 'NOT_REQUIRED' as const,
                              },
                          },
                      }
                    : {}),
            });
            if (!updated) throw new AppError("Failed to decline estimate", HttpStatus.INTERNAL_SERVER_ERROR);

            if (requestId && this.serviceRequestRepository) {
                try {
                    await this.serviceRequestRepository.update(requestId, {
                        status: ServiceRequestStatus.CANCELLED
                    });
                } catch {
                    // Non-fatal sync error
                }
            }

            const customerUserId = extractEntityId(updated.customerId);
            if (customerUserId) {
                this.eventBus?.publish<OrderStatusEvent>(
                    EVENT_TYPES.ORDER_STATUS_EVENT,
                    {
                        userId: customerUserId,
                        recipientRole: UserRole.USER,
                        status: "Closed without repair",
                        orderNumber: updated.orderNumber,
                        title: "Order closed without repair",
                        message: `Order #${updated.orderNumber} has been closed without repair. No diagnostic fee was charged.`,
                        data: { orderId: updated.id, orderNumber: updated.orderNumber },
                    }
                );
            }

            if (providerUserId) {
                this.eventBus?.publish<OrderStatusEvent>(
                    EVENT_TYPES.ORDER_STATUS_EVENT,
                    {
                        userId: providerUserId,
                        recipientRole: UserRole.PROVIDER,
                        status: "Estimate declined",
                        orderNumber: updated.orderNumber,
                        title: "Repair estimate declined",
                        message: `Customer declined the repair estimate for order #${updated.orderNumber}. Order closed without repair (no diagnostic fee).`,
                        data: { orderId: updated.id, orderNumber: updated.orderNumber },
                    }
                );
            }

            await publishOrderSync(this.eventBus, updated, "REJECTED", ServiceRequestStatus.CANCELLED);

            return updated;
        }
    }
}
