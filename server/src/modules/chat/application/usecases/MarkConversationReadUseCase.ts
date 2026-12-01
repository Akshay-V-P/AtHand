import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { ChatConversationReadEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { IConversationRepository } from "../../domain/repositories/IConversationRepository";
import { MarkConversationReadDTO } from "../dtos/ChatDTOs";

export class MarkConversationReadUseCase
    implements IUsecase<MarkConversationReadDTO, { conversationId: string; readAt: string }>
{
    constructor(
        private readonly conversationRepository: IConversationRepository,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(
        data: MarkConversationReadDTO
    ): Promise<{ conversationId: string; readAt: string }> {
        const conversation = await this.conversationRepository.findById(
            data.conversationId
        );
        if (!conversation) {
            throw new AppError("Conversation not found", HttpStatus.NOT_FOUND);
        }

        const isParticipant = conversation.participants.some(
            (p) => p.userId === data.userId
        );
        if (!isParticipant) {
            throw new AppError(
                "Unauthorized to access this conversation",
                HttpStatus.FORBIDDEN
            );
        }

        const readAt = new Date();
        await this.conversationRepository.updateParticipantLastRead(
            data.conversationId,
            data.userId,
            readAt
        );

        const readAtIso = readAt.toISOString();
        this.eventBus?.publish<ChatConversationReadEvent>(
            EVENT_TYPES.CHAT_CONVERSATION_READ,
            {
                conversationId: conversation.id!,
                contextType: conversation.contextType,
                contextId: conversation.contextId,
                participantUserIds: conversation.participants.map((p) => p.userId),
                readByUserId: data.userId,
                readAt: readAtIso,
            }
        );

        return {
            conversationId: conversation.id!,
            readAt: readAtIso,
        };
    }
}
