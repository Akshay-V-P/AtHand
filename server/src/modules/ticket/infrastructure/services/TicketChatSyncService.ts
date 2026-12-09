import {
    ChatConversationUpdatedEvent,
    ChatMessageSentEvent,
} from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { ChatMapper } from "../../../chat/application/mappers/ChatMapper";
import { ChatContextType } from "../../../chat/domain/enums/ChatContextType";
import { ChatMessageType } from "../../../chat/domain/enums/ChatMessageType";
import { ChatParticipantRole } from "../../../chat/domain/enums/ChatParticipantRole";
import { IChatMessageRepository } from "../../../chat/domain/repositories/IChatMessageRepository";
import { IConversationRepository } from "../../../chat/domain/repositories/IConversationRepository";
import { ITicketChatSyncService } from "../../application/ports/ITicketChatSyncService";
import { Ticket } from "../../domain/entities/Ticket";
import { DisputeChatContextResolver } from "../resolvers/DisputeChatContextResolver";

export class TicketChatSyncService implements ITicketChatSyncService {
    constructor(
        private readonly conversationRepository: IConversationRepository,
        private readonly chatMessageRepository: IChatMessageRepository,
        private readonly disputeChatContextResolver: DisputeChatContextResolver,
        private readonly eventBus: IEventBus
    ) {}

    async syncTicketConversation(ticket: Ticket): Promise<void> {
        if (!ticket.id) return;

        const existing = await this.conversationRepository.findByContext(
            ChatContextType.DISPUTE,
            ticket.id
        );
        if (!existing?.id) return;

        const context = await this.disputeChatContextResolver.resolveParticipants(
            ticket.id
        );
        if (!context) return;

        await this.conversationRepository.syncParticipants(
            existing.id,
            context.participants,
            context.status,
            context.metadata
        );

        this.eventBus.publish<ChatConversationUpdatedEvent>(
            EVENT_TYPES.CHAT_CONVERSATION_UPDATED,
            {
                conversationId: existing.id,
                contextType: ChatContextType.DISPUTE,
                contextId: context.contextId,
                participantUserIds: context.participants.map((p) => p.userId),
                status: context.status,
                isWritable: context.isWritable,
                metadata: context.metadata,
            }
        );
    }

    async appendSystemMessage(params: {
        ticket: Ticket;
        actorId: string;
        actorRole: ChatParticipantRole;
        content: string;
    }): Promise<void> {
        const { ticket, actorId, actorRole, content } = params;
        if (!ticket.id) return;

        const context = await this.disputeChatContextResolver.resolveParticipants(
            ticket.id
        );
        if (!context) return;

        const { conversation } =
            await this.conversationRepository.createOrGetByContext({
                contextType: ChatContextType.DISPUTE,
                contextId: context.contextId,
                participants: context.participants,
                status: context.status,
                metadata: context.metadata,
            });

        if (!conversation.id) return;

        const saved = await this.chatMessageRepository.create({
            conversationId: conversation.id,
            senderId: actorId,
            senderRole: actorRole,
            messageType: ChatMessageType.SYSTEM,
            content,
        });

        this.eventBus.publish<ChatMessageSentEvent>(EVENT_TYPES.CHAT_MESSAGE_SENT, {
            conversationId: conversation.id,
            contextType: ChatContextType.DISPUTE,
            contextId: context.contextId,
            participantUserIds: context.participants.map((p) => p.userId),
            message: ChatMapper.toMessageDTO(saved),
        });
    }
}
