import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { IChatMessageRepository } from "../../domain/repositories/IChatMessageRepository";
import { IConversationRepository } from "../../domain/repositories/IConversationRepository";
import {
    GetConversationMessagesDTO,
    GetConversationMessagesResultDTO,
} from "../dtos/ChatDTOs";
import { ChatMapper } from "../mappers/ChatMapper";
import { IParticipantProfileLoader } from "../ports/IParticipantProfileLoader";

export class GetConversationMessagesUseCase
    implements
        IUsecase<GetConversationMessagesDTO, GetConversationMessagesResultDTO>
{
    constructor(
        private readonly conversationRepository: IConversationRepository,
        private readonly chatMessageRepository: IChatMessageRepository,
        private readonly participantProfileLoader: IParticipantProfileLoader
    ) {}

    async execute(
        data: GetConversationMessagesDTO
    ): Promise<GetConversationMessagesResultDTO> {
        const conversation = await this.conversationRepository.findById(
            data.conversationId
        );
        if (!conversation) {
            throw new AppError("Conversation not found", HttpStatus.NOT_FOUND);
        }

        const participant = conversation.participants.find(
            (p) => p.userId === data.userId
        );
        if (!participant) {
            throw new AppError(
                "Unauthorized to access this conversation",
                HttpStatus.FORBIDDEN
            );
        }

        const [messagesPage, profiles, unreadCount] = await Promise.all([
            this.chatMessageRepository.findPaginatedByConversationId(
                data.conversationId,
                {
                    before: data.before,
                    limit: data.limit,
                }
            ),
            this.participantProfileLoader.loadProfiles(conversation.participants),
            this.chatMessageRepository.countUnreadMessages(
                data.conversationId,
                data.userId,
                participant.lastReadAt
            ),
        ]);

        const nameByUserId = new Map(profiles.map((p) => [p.userId, p.name]));

        return {
            conversation: ChatMapper.toConversationDTO(conversation, {
                participants: profiles,
                unreadCount,
                viewerRole: participant.role,
            }),
            items: messagesPage.items.map((msg) =>
                ChatMapper.toMessageDTO(msg, nameByUserId.get(msg.senderId))
            ),
            hasMore: messagesPage.hasMore,
            nextCursor: messagesPage.nextCursor,
        };
    }
}
