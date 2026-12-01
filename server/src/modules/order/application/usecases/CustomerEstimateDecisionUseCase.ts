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
            const updated = await this.orderRepository.update(data.orderId, {
                status: OrderStatus.REPAIR_IN_PROGRESS,
                repairEstimate: {
                    ...order.repairEstimate,
                    status: 'APPROVED',
                    decidedAt: now
                }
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
            
            const updated = await this.orderRepository.update(data.orderId, {
                status: OrderStatus.CLOSED_WITHOUT_REPAIR,
                repairEstimate: {
                    ...order.repairEstimate,
                    status: 'REJECTED',
                    rejectionReason: data.rejectionReason || "Customer declined estimate",
                    decidedAt: now
                }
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

            if (providerUserId) {
                this.eventBus?.publish<OrderStatusEvent>(
                    EVENT_TYPES.ORDER_STATUS_EVENT,
                    {
                        userId: providerUserId,
                        recipientRole: UserRole.PROVIDER,
                        status: "Estimate declined",
                        orderNumber: updated.orderNumber,
                        title: "Repair estimate declined",
                        message: `Customer declined the repair estimate for order #${updated.orderNumber}.`,
                        data: { orderId: updated.id, orderNumber: updated.orderNumber },
                    }
                );
            }

            await publishOrderSync(this.eventBus, updated, "REJECTED", ServiceRequestStatus.CANCELLED);

            return updated;
        }
    }
}
