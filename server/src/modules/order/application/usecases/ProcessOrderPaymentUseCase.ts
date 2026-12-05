import { OrderRepository } from "../../infrastructure/database/repositories/OrderRepository";
import { IServiceRequestRepository } from "../../../service-request/domain/repositories/IServiceRequestRepository";
import { IOrder } from "../../domain/entities/OrderEntity";
import { OrderStatus } from "../../domain/enums/OrderStatus";
import { ServiceRequestStatus } from "../../../service-request/domain/enums/ServiceRequestStatus";
import { ServiceMode } from "../../../../shared/enums/ServiceMode";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { OrderStatusEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { extractEntityId, publishOrderSync, resolveProviderUserId } from "../utils/orderActorHelpers";

export type OrderChargePaymentType = "ORDER_PAYMENT" | "TRAVEL_FEE" | "DIAGNOSTIC_FEE";

export class ProcessOrderPaymentUseCase {
    constructor(
        private orderRepository: OrderRepository,
        private serviceRequestRepository: IServiceRequestRepository,
        private readonly eventBus?: IEventBus
    ) { }

    async execute(data: {
        orderId: string;
        customerId: string;
        paymentMethod: string;
        chargeType?: OrderChargePaymentType;
        paymentReference?: string;
    }): Promise<IOrder> {
        const order = await this.orderRepository.findById(data.orderId);
        if (!order) throw new AppError("Order not found", HttpStatus.NOT_FOUND);

        const orderCustomerId = (order.customerId as any)?._id?.toString() || order.customerId?.toString();
        if (orderCustomerId !== data.customerId.toString()) {
            throw new AppError("Unauthorized: Only the customer can process payment", HttpStatus.FORBIDDEN);
        }

        const chargeType: OrderChargePaymentType = data.chargeType || "ORDER_PAYMENT";
        const now = new Date();
        const txnRef = data.paymentReference || `TXN-${Date.now().toString().slice(-8)}`;

        if (chargeType === "TRAVEL_FEE") {
            if (order.serviceMode !== ServiceMode.ONSITE || !order.charges?.travel?.applicable) {
                throw new AppError("Travel fee is not applicable to non-onsite orders", HttpStatus.BAD_REQUEST);
            }
            if (order.charges.travel.paymentStatus === "PAID") {
                return order;
            }

            const nextStatus =
                order.status === OrderStatus.TRAVEL_FEE_PENDING ? OrderStatus.ACCEPTED : order.status;

            const updated = await this.orderRepository.update(data.orderId, {
                status: nextStatus,
                charges: {
                    travel: {
                        ...order.charges.travel,
                        paymentStatus: "PAID",
                        paymentReference: txnRef,
                        paidAt: now,
                    },
                    diagnostic: order.charges.diagnostic ?? {
                        performed: false,
                        fee: 0,
                        status: "NOT_REQUIRED",
                    },
                },
            });
            if (!updated) throw new AppError("Failed to update travel fee payment", HttpStatus.INTERNAL_SERVER_ERROR);

            const travelAmount = order.charges.travel.amount;
            const providerUserId = await resolveProviderUserId(updated.providerId);
            if (providerUserId) {
                this.eventBus?.publish<OrderStatusEvent>(
                    EVENT_TYPES.ORDER_STATUS_EVENT,
                    {
                        userId: providerUserId,
                        recipientRole: UserRole.PROVIDER,
                        status: "Onsite booking confirmed",
                        orderNumber: updated.orderNumber,
                        title: "Travel fee paid & booking confirmed",
                        message: `Customer paid the ₹${travelAmount} onsite travel fee for order #${updated.orderNumber}. Your visit is confirmed.`,
                        data: { orderId: updated.id, orderNumber: updated.orderNumber, amount: travelAmount },
                    }
                );
            }

            const customerUserId = extractEntityId(updated.customerId);
            if (customerUserId) {
                this.eventBus?.publish<OrderStatusEvent>(
                    EVENT_TYPES.ORDER_STATUS_EVENT,
                    {
                        userId: customerUserId,
                        recipientRole: UserRole.USER,
                        status: "Onsite booking confirmed",
                        orderNumber: updated.orderNumber,
                        title: "Onsite travel fee paid",
                        message: `Your ₹${travelAmount} onsite travel fee payment for order #${updated.orderNumber} succeeded. Technician visit is confirmed.`,
                        data: { orderId: updated.id, orderNumber: updated.orderNumber, amount: travelAmount },
                    }
                );
            }

            await publishOrderSync(this.eventBus, updated, "UPDATED");
            return updated;
        }

        if (chargeType === "DIAGNOSTIC_FEE") {
            if (!order.charges?.diagnostic?.performed || !(order.charges.diagnostic.fee > 0)) {
                throw new AppError("No diagnostic fee obligation exists for this order", HttpStatus.BAD_REQUEST);
            }
            if (
                order.charges.diagnostic.status === "PAID" &&
                order.status === OrderStatus.CLOSED_WITHOUT_REPAIR
            ) {
                return order;
            }

            const diagFee = order.charges.diagnostic.fee;
            const updated = await this.orderRepository.update(data.orderId, {
                status: OrderStatus.CLOSED_WITHOUT_REPAIR,
                charges: {
                    travel: order.charges.travel ?? {
                        applicable: false,
                        amount: 0,
                        paymentStatus: "NOT_REQUIRED",
                    },
                    diagnostic: {
                        ...order.charges.diagnostic,
                        status: "PAID",
                        paymentReference: txnRef,
                        paidAt: now,
                    },
                },
            });
            if (!updated) throw new AppError("Failed to update diagnostic fee payment", HttpStatus.INTERNAL_SERVER_ERROR);

            const requestId = extractEntityId(order.requestId);
            if (requestId) {
                await this.serviceRequestRepository.update(requestId, {
                    status: ServiceRequestStatus.CANCELLED,
                });
            }

            const providerUserId = await resolveProviderUserId(updated.providerId);
            if (providerUserId) {
                this.eventBus?.publish<OrderStatusEvent>(
                    EVENT_TYPES.ORDER_STATUS_EVENT,
                    {
                        userId: providerUserId,
                        recipientRole: UserRole.PROVIDER,
                        status: "Diagnostic fee settled",
                        orderNumber: updated.orderNumber,
                        title: "Diagnostic fee received",
                        message: `Customer paid the ₹${diagFee} diagnostic fee for order #${updated.orderNumber}. Order is now closed without repair.`,
                        data: { orderId: updated.id, orderNumber: updated.orderNumber, amount: diagFee },
                    }
                );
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
                        title: "Diagnostic payment complete",
                        message: `Your ₹${diagFee} diagnostic fee for order #${updated.orderNumber} was received. The order has been closed without repair.`,
                        data: { orderId: updated.id, orderNumber: updated.orderNumber, amount: diagFee },
                    }
                );
            }

            await publishOrderSync(this.eventBus, updated, "REJECTED", ServiceRequestStatus.CANCELLED);
            return updated;
        }

        // Standard repair order payment
        if (
            order.status === OrderStatus.TRAVEL_FEE_PENDING ||
            order.status === OrderStatus.DIAGNOSTIC_FEE_PENDING ||
            order.status === OrderStatus.CLOSED_WITHOUT_REPAIR ||
            order.status === OrderStatus.CANCELLED
        ) {
            throw new AppError(
                `Repair payment cannot be processed while order is in ${order.status} status`,
                HttpStatus.BAD_REQUEST
            );
        }

        if (order.payment?.status === "PAID" && order.status === OrderStatus.COMPLETED) {
            return order;
        }

        const totalToPay = order.finalAmount ?? order.initialQuoteAmount;

        const updated = await this.orderRepository.update(data.orderId, {
            status: OrderStatus.COMPLETED,
            payment: {
                ...(order.payment || {}),
                totalAmount: totalToPay,
                status: 'PAID',
                paymentMethod: data.paymentMethod || 'ONLINE',
                paidAt: now,
                transactionReference: txnRef
            }
        });

        if (!updated) throw new AppError("Failed to update payment", HttpStatus.INTERNAL_SERVER_ERROR);

        
        const requestId = extractEntityId(order.requestId);
        if (requestId) {
            await this.serviceRequestRepository.update(requestId, {
                status: ServiceRequestStatus.COMPLETED
            });
        }

        const providerUserId = await resolveProviderUserId(updated.providerId);
        if (providerUserId) {
            this.eventBus?.publish<OrderStatusEvent>(
                EVENT_TYPES.ORDER_STATUS_EVENT,
                {
                    userId: providerUserId,
                    recipientRole: UserRole.PROVIDER,
                    status: "Payment completed",
                    orderNumber: updated.orderNumber,
                    title: "Order payment received",
                    message: `Customer completed payment of ₹${totalToPay} for order #${updated.orderNumber}.`,
                    data: { orderId: updated.id, orderNumber: updated.orderNumber, amount: totalToPay },
                }
            );
        }

        await publishOrderSync(this.eventBus, updated, "UPDATED", ServiceRequestStatus.COMPLETED);

        return updated;
    }
}
