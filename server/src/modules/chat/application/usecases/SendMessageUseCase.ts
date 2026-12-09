import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { ChatMessageSentEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { ChatMessageType } from "../../domain/enums/ChatMessageType";
import { ConversationStatus } from "../../domain/enums/ConversationStatus";
import { IChatMessageRepository } from "../../domain/repositories/IChatMessageRepository";
import { IConversationRepository } from "../../domain/repositories/IConversationRepository";
import { ChatContextResolverRegistry } from "../../infrastructure/resolvers/ChatContextResolverRegistry";
import { ChatMessageResponseDTO, SendMessageDTO } from "../dtos/ChatDTOs";
import { ChatMapper } from "../mappers/ChatMapper";
import { IParticipantProfileLoader } from "../ports/IParticipantProfileLoader";

export class SendMessageUseCase
    implements IUsecase<SendMessageDTO, ChatMessageResponseDTO>
{
    constructor(
        private readonly conversationRepository: IConversationRepository,
        private readonly chatMessageRepository: IChatMessageRepository,
        private readonly contextResolverRegistry: ChatContextResolverRegistry,
        private readonly participantProfileLoader: IParticipantProfileLoader,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(data: SendMessageDTO): Promise<ChatMessageResponseDTO> {
        const rawContent = (data.content || "").trim();
        const attachments = data.attachments?.filter((att) => Boolean(att?.key?.trim())) || [];

        if (!rawContent && attachments.length === 0) {
            throw new AppError(
                "Message content or at least one attachment is required",
                HttpStatus.BAD_REQUEST
            );
        }

        const existingConversation = await this.conversationRepository.findById(
            data.conversationId
        );
        if (!existingConversation) {
            throw new AppError("Conversation not found", HttpStatus.NOT_FOUND);
        }

        const resolver = this.contextResolverRegistry.getResolver(
            existingConversation.contextType
        );
        const context = await resolver.resolve(existingConversation.contextId, {
            userId: data.senderId,
            roles: data.roles,
        });

        const conversation =
            (await this.conversationRepository.syncParticipants(
                existingConversation.id!,
                context.participants,
                context.status,
                context.metadata
            )) || existingConversation;

        if (!context.isWritable || conversation.status !== ConversationStatus.ACTIVE) {
            throw new AppError(
                "This conversation is closed and no longer accepts new messages",
                HttpStatus.BAD_REQUEST
            );
        }

        if (data.clientMessageId) {
            const duplicate = await this.chatMessageRepository.findByClientMessageId(
                data.conversationId,
                data.clientMessageId
            );
            if (duplicate) {
                const profiles = await this.participantProfileLoader.loadProfiles(
                    conversation.participants
                );
                const senderName = profiles.find((p) => p.userId === duplicate.senderId)?.name;
                return ChatMapper.toMessageDTO(duplicate, senderName);
            }
        }

        const resolvedMessageType =
            data.messageType ??
            (attachments.length > 0 && !rawContent
                ? ChatMessageType.IMAGE
                : ChatMessageType.TEXT);

        const created = await this.chatMessageRepository.create({
            conversationId: data.conversationId,
            senderId: data.senderId,
            senderRole: context.requesterRole,
            messageType: resolvedMessageType,
            content: rawContent,
            attachments: attachments.length > 0 ? attachments : undefined,
            clientMessageId: data.clientMessageId,
        });

        const now = created.createdAt ?? new Date();
        const previewContent =
            rawContent ||
            (attachments.length > 1
                ? `Sent ${attachments.length} images`
                : "Sent an image");

        await this.conversationRepository.updateLastMessage(
            data.conversationId,
            {
                content: previewContent,
                senderId: data.senderId,
                senderRole: context.requesterRole,
                messageType: resolvedMessageType,
                createdAt: now,
            },
            data.senderId,
            now
        );

        const profiles = await this.participantProfileLoader.loadProfiles(
            conversation.participants
        );
        const senderName = profiles.find((p) => p.userId === data.senderId)?.name;
        const messageDto = ChatMapper.toMessageDTO(created, senderName);

        const participantUserIds = conversation.participants.map((p) => p.userId);
        this.eventBus?.publish<ChatMessageSentEvent>(EVENT_TYPES.CHAT_MESSAGE_SENT, {
            conversationId: conversation.id!,
            contextType: conversation.contextType,
            contextId: conversation.contextId,
            participantUserIds,
            message: messageDto,
        });

        return messageDto;
    }
}
