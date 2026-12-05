import { OrderRepository } from "../../infrastructure/database/repositories/OrderRepository";
import { IOrder } from "../../domain/entities/OrderEntity";
import { OrderStatus } from "../../domain/enums/OrderStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import mongoose from "mongoose";
import ProviderModel from "../../../provider/infrastructure/database/models/ProviderModel";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { OrderStatusEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { extractEntityId, publishOrderSync } from "../utils/orderActorHelpers";

export class SubmitDiagnosisUseCase {
    constructor(
        private orderRepository: OrderRepository,
        private readonly eventBus: IEventBus,
        private readonly providerRepository?: IProviderRepository
    ) { }

    async execute(data: {
        orderId: string;
        providerUserId: string;
        summary: string;
        identifiedIssues: string[];
    }): Promise<IOrder> {
        const order = await this.orderRepository.findById(data.orderId);
        if (!order) throw new AppError("Order not found", HttpStatus.NOT_FOUND);

        const providerUserId = (order.providerId as any)?.userId?.toString() ||
            (order.providerId as any)?._id?.toString() ||
            order.providerId?.toString();

        const rawProvId = (order.providerId as any)?._id?.toString() || order.providerId?.toString();
        let isAuthorized = providerUserId === data.providerUserId;
        if (!isAuthorized && rawProvId && this.providerRepository) {
            const matchedProvider = await this.providerRepository.findById(rawProvId);
            if (matchedProvider && matchedProvider.userId?.toString() === data.providerUserId) {
                isAuthorized = true;
            }
        }
        if (!isAuthorized && rawProvId && mongoose.Types.ObjectId.isValid(rawProvId) && mongoose.connection.readyState === 1) {
            isAuthorized = Boolean(await ProviderModel.exists({ _id: rawProvId, userId: data.providerUserId }));
        }

        if (!isAuthorized) {
            throw new AppError("Unauthorized: Only the assigned technician can record diagnosis", HttpStatus.FORBIDDEN);
        }

        if (
            order.status === OrderStatus.TRAVEL_FEE_PENDING ||
            (order.charges?.travel?.applicable && order.charges.travel.paymentStatus !== "PAID")
        ) {
            throw new AppError(
                "Cannot record diagnosis before the customer pays the onsite travel fee",
                HttpStatus.BAD_REQUEST
            );
        }

        const blockedStatuses = new Set<string>([
            OrderStatus.ESTIMATE_PENDING_APPROVAL,
            OrderStatus.DIAGNOSTIC_FEE_PENDING,
            OrderStatus.REPAIR_IN_PROGRESS,
            OrderStatus.WAITING_FOR_PAYMENT,
            OrderStatus.COMPLETED,
            OrderStatus.CLOSED_WITHOUT_REPAIR,
            OrderStatus.CANCELLED,
        ]);
        if (blockedStatuses.has(String(order.status).toUpperCase())) {
            throw new AppError(
                `Cannot modify diagnosis when order is in ${order.status} status`,
                HttpStatus.BAD_REQUEST
            );
        }

        const updated = await this.orderRepository.update(data.orderId, {
            status: OrderStatus.DIAGNOSIS_IN_PROGRESS,
            diagnosis: {
                summary: data.summary,
                identifiedIssues: data.identifiedIssues,
                completedAt: new Date()
            }
        });


        if (!updated) throw new AppError("Failed to update diagnosis", HttpStatus.INTERNAL_SERVER_ERROR);

        const customerUserId = extractEntityId(updated.customerId);

        if (customerUserId) {
            this.eventBus.publish<OrderStatusEvent>(
                EVENT_TYPES.ORDER_STATUS_EVENT,
                {
                    status: "Diagnosis complete",
                    orderNumber: updated.orderNumber,
                    userId: customerUserId,
                    recipientRole: UserRole.USER,
                    title: "Diagnosis completed",
                    message: `Diagnosis has been recorded for order #${updated.orderNumber}.`,
                    data: { orderId: updated.id, orderNumber: updated.orderNumber },
                }
            );
        }

        await publishOrderSync(this.eventBus, updated, "UPDATED");

        return updated;
    }
}
