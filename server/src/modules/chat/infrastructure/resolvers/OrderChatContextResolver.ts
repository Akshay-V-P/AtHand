import { isValidObjectId } from "mongoose";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import {
    extractEntityId,
    resolveProviderUserId,
} from "../../../order/application/utils/orderActorHelpers";
import { OrderStatus } from "../../../order/domain/enums/OrderStatus";
import { OrderRepository } from "../../../order/infrastructure/database/repositories/OrderRepository";
import { ChatContextType } from "../../domain/enums/ChatContextType";
import { ChatParticipantRole } from "../../domain/enums/ChatParticipantRole";
import { ConversationStatus } from "../../domain/enums/ConversationStatus";
import {
    ChatRequester,
    IChatContextResolver,
    ResolvedChatContext,
} from "../../domain/services/IChatContextResolver";

const LOCKED_ORDER_STATUSES = new Set<string>([
    OrderStatus.COMPLETED,
    OrderStatus.CANCELLED,
    OrderStatus.CLOSED_WITHOUT_REPAIR,
]);

export class OrderChatContextResolver implements IChatContextResolver {
    constructor(private readonly orderRepository: OrderRepository) {}

    supports(contextType: ChatContextType): boolean {
        return contextType === ChatContextType.ORDER;
    }

    async resolveParticipants(
        contextId: string
    ): Promise<Omit<ResolvedChatContext, "requesterRole"> | null> {
        if (!isValidObjectId(contextId)) {
            return null;
        }

        const order = await this.orderRepository.findById(contextId);
        if (!order) {
            return null;
        }

        const customerUserId = extractEntityId(order.customerId);
        const providerUserId = await resolveProviderUserId(order.providerId);

        const participants = [
            ...(customerUserId
                ? [{ userId: customerUserId, role: ChatParticipantRole.CUSTOMER }]
                : []),
            ...(providerUserId
                ? [{ userId: providerUserId, role: ChatParticipantRole.PROVIDER }]
                : []),
        ];

        const normalizedStatus = String(order.status || "").toUpperCase();
        const isPaid = String(order.payment?.status || "").toUpperCase() === "PAID";
        const isLocked = LOCKED_ORDER_STATUSES.has(normalizedStatus) || isPaid;
        const requestObj =
            order.requestId && typeof (order.requestId as unknown) === "object"
                ? (order.requestId as unknown as { title?: string })
                : null;
        const providerObj =
            order.providerId && typeof (order.providerId as unknown) === "object"
                ? (order.providerId as unknown as { businessName?: string })
                : null;

        return {
            contextType: ChatContextType.ORDER,
            contextId: order.id || contextId,
            participants,
            isWritable: !isLocked,
            status: isLocked ? ConversationStatus.LOCKED : ConversationStatus.ACTIVE,
            title: `Order #${order.orderNumber}`,
            subtitle: requestObj?.title || providerObj?.businessName || undefined,
            metadata: {
                orderNumber: order.orderNumber,
                orderStatus: order.status,
                requestTitle: requestObj?.title,
                providerBusinessName: providerObj?.businessName,
            },
        };
    }

    async resolve(
        contextId: string,
        requester: ChatRequester
    ): Promise<ResolvedChatContext> {
        if (!isValidObjectId(contextId)) {
            throw new AppError("Invalid order ID", HttpStatus.BAD_REQUEST);
        }

        const base = await this.resolveParticipants(contextId);
        if (!base) {
            throw new AppError("Order not found", HttpStatus.NOT_FOUND);
        }

        const matchedParticipant = base.participants.find(
            (participant) => participant.userId === requester.userId
        );

        if (!matchedParticipant) {
            throw new AppError(
                "Unauthorized to access chat for this order",
                HttpStatus.FORBIDDEN
            );
        }

        return {
            ...base,
            requesterRole: matchedParticipant.role,
        };
    }
}
