import { OrderRepository } from "../../infrastructure/database/repositories/OrderRepository";
import { IServiceRequestRepository } from "../../../service-request/domain/repositories/IServiceRequestRepository";
import { IOrder } from "../../domain/entities/OrderEntity";
import { OrderStatus } from "../../domain/enums/OrderStatus";
import { ServiceRequestStatus } from "../../../service-request/domain/enums/ServiceRequestStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { OrderStatusEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { extractEntityId, publishOrderSync, resolveProviderUserId } from "../utils/orderActorHelpers";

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
    }): Promise<IOrder> {
        const order = await this.orderRepository.findById(data.orderId);
        if (!order) throw new AppError("Order not found", HttpStatus.NOT_FOUND);

        const orderCustomerId = (order.customerId as any)?._id?.toString() || order.customerId?.toString();
        if (orderCustomerId !== data.customerId) {
            throw new AppError("Unauthorized: Only the customer can process payment", HttpStatus.FORBIDDEN);
        }

        const totalToPay = order.finalAmount || order.initialQuoteAmount;

        const updated = await this.orderRepository.update(data.orderId, {
            status: OrderStatus.COMPLETED,
            payment: {
                ...(order.payment || {}),
                totalAmount: totalToPay,
                status: 'PAID',
                paymentMethod: data.paymentMethod || 'ONLINE',
                paidAt: new Date(),
                transactionReference: `TXN-${Date.now().toString().slice(-8)}`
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
