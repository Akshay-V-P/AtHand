import { OrderRepository } from "../../infrastructure/database/repositories/OrderRepository";
import { IOrder } from "../../domain/entities/OrderEntity";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import ProviderModel from "../../../provider/infrastructure/database/models/ProviderModel";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { OrderStatusEvent } from "../../../../shared/events/EventPayloads";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { extractEntityId, publishOrderSync } from "../utils/orderActorHelpers";

export class ReplyToOrderReviewUseCase {
    constructor(
        private readonly orderRepository: OrderRepository,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(data: {
        orderId: string;
        providerUserId: string;
        message: string;
    }): Promise<IOrder> {
        const trimmedMessage = data.message?.trim();
        if (!trimmedMessage) {
            throw new AppError("Reply message cannot be empty", HttpStatus.BAD_REQUEST);
        }

        const order = await this.orderRepository.findById(data.orderId);
        if (!order) {
            throw new AppError("Order not found", HttpStatus.NOT_FOUND);
        }

        const providerUserId =
            (order.providerId as any)?.userId?.toString() ||
            (order.providerId as any)?._id?.toString() ||
            order.providerId?.toString();

        const rawProvId = (order.providerId as any)?._id?.toString() || order.providerId?.toString();
        const isProvider = rawProvId
            ? await ProviderModel.exists({ _id: rawProvId, userId: data.providerUserId })
            : false;

        if (providerUserId !== data.providerUserId && !isProvider) {
            throw new AppError(
                "Unauthorized: Only the assigned provider can reply to this review",
                HttpStatus.FORBIDDEN
            );
        }

        if (!order.review?.rating) {
            throw new AppError("No customer review exists on this order yet", HttpStatus.BAD_REQUEST);
        }

        const now = new Date();
        const isEditing = Boolean(order.review.reply?.repliedAt);
        const replyPayload = {
            message: trimmedMessage,
            repliedAt: order.review.reply?.repliedAt ? new Date(order.review.reply.repliedAt) : now,
            ...(isEditing ? { updatedAt: now } : {}),
        };

        const updated = await this.orderRepository.replyToReview(data.orderId, replyPayload);
        if (!updated) {
            throw new AppError("Failed to save review reply", HttpStatus.INTERNAL_SERVER_ERROR);
        }

        const customerUserId = extractEntityId(updated.customerId);
        if (customerUserId && !isEditing) {
            this.eventBus?.publish<OrderStatusEvent>(EVENT_TYPES.ORDER_STATUS_EVENT, {
                userId: customerUserId,
                recipientRole: UserRole.USER,
                type: "REVIEW_REPLY",
                status: "Review reply received",
                orderNumber: updated.orderNumber,
                title: "Provider replied to your review",
                message: `The service provider responded to your review on order #${updated.orderNumber}.`,
                data: {
                    orderId: updated.id,
                    orderNumber: updated.orderNumber,
                },
            });
        }

        await publishOrderSync(this.eventBus, updated, "UPDATED");

        return updated;
    }
}
