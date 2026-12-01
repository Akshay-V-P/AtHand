import {
    ChatConversationUpdatedEvent,
    ChatMessageSentEvent,
    OrderSyncEvent,
} from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { ChatContextType } from "../../domain/enums/ChatContextType";
import { ChatMessageType } from "../../domain/enums/ChatMessageType";
import { ConversationStatus } from "../../domain/enums/ConversationStatus";
import { IChatMessageRepository } from "../../domain/repositories/IChatMessageRepository";
import { IConversationRepository } from "../../domain/repositories/IConversationRepository";
import { OrderChatContextResolver } from "../../infrastructure/resolvers/OrderChatContextResolver";
import { ChatMapper } from "../mappers/ChatMapper";

export class OrderChatInitListener {
    constructor(
        private readonly eventBus: IEventBus,
        private readonly conversationRepository: IConversationRepository,
        private readonly chatMessageRepository: IChatMessageRepository,
        private readonly orderChatContextResolver: OrderChatContextResolver
    ) {}

    register(): void {
        this.eventBus.subscribe<OrderSyncEvent>(
            EVENT_TYPES.ORDER_SYNC,
            this.handleOrderSync
        );
    }

    private handleOrderSync = async (event: OrderSyncEvent): Promise<void> => {
        try {
            if (!event?.orderId) return;

            if (event.action === "CREATED") {
                const context = await this.orderChatContextResolver.resolveParticipants(
                    event.orderId
                );
                if (!context || context.participants.length === 0) return;

                const { conversation, created } =
                    await this.conversationRepository.createOrGetByContext({
                        contextType: ChatContextType.ORDER,
                        contextId: context.contextId,
                        participants: context.participants,
                        status: context.status,
                        metadata: context.metadata,
                    });

                if (created && conversation.id) {
                    const starter = context.participants[0];
                    const orderNumber =
                        (context.metadata?.orderNumber as string | undefined) || "";
                    const systemContent = orderNumber
                        ? `Order #${orderNumber} created. You can now chat directly here.`
                        : "Order created. You can now chat directly here.";

                    await this.chatMessageRepository.create({
                        conversationId: conversation.id,
                        senderId: starter.userId,
                        senderRole: starter.role,
                        messageType: ChatMessageType.SYSTEM,
                        content: systemContent,
                    });
                }
                return;
            }

            const existing = await this.conversationRepository.findByContext(
                ChatContextType.ORDER,
                event.orderId
            );
            if (!existing?.id) return;

            const context = await this.orderChatContextResolver.resolveParticipants(
                event.orderId
            );
            if (!context) return;

            const previousStatus = existing.status;

            await this.conversationRepository.syncParticipants(
                existing.id,
                context.participants,
                context.status,
                context.metadata
            );

            if (
                previousStatus !== ConversationStatus.LOCKED &&
                context.status === ConversationStatus.LOCKED &&
                context.participants.length > 0
            ) {
                const starter = context.participants[0];
                const orderStatus = String(
                    context.metadata?.orderStatus || ""
                ).toUpperCase();
                const systemContent =
                    orderStatus === "COMPLETED"
                        ? "Order completed. This chat is now read-only."
                        : "Order closed. This chat is now read-only.";

                const systemMessage = await this.chatMessageRepository.create({
                    conversationId: existing.id,
                    senderId: starter.userId,
                    senderRole: starter.role,
                    messageType: ChatMessageType.SYSTEM,
                    content: systemContent,
                });

                const participantUserIds = context.participants.map((p) => p.userId);
                this.eventBus.publish<ChatMessageSentEvent>(
                    EVENT_TYPES.CHAT_MESSAGE_SENT,
                    {
                        conversationId: existing.id,
                        contextType: ChatContextType.ORDER,
                        contextId: context.contextId,
                        participantUserIds,
                        message: ChatMapper.toMessageDTO(systemMessage),
                    }
                );

                this.eventBus.publish<ChatConversationUpdatedEvent>(
                    EVENT_TYPES.CHAT_CONVERSATION_UPDATED,
                    {
                        conversationId: existing.id,
                        contextType: ChatContextType.ORDER,
                        contextId: context.contextId,
                        participantUserIds,
                        status: context.status,
                        isWritable: context.isWritable,
                        metadata: context.metadata,
                    }
                );
            }
        } catch (error) {
            console.error("Failed to handle ORDER_SYNC in OrderChatInitListener:", error);
        }
    };
}
