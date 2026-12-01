import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { IChatMessageRepository } from "../../domain/repositories/IChatMessageRepository";
import { IConversationRepository } from "../../domain/repositories/IConversationRepository";
import {
    ConversationResponseDTO,
    GetUserConversationsDTO,
} from "../dtos/ChatDTOs";
import { ChatMapper } from "../mappers/ChatMapper";
import { IParticipantProfileLoader } from "../ports/IParticipantProfileLoader";

export class GetUserConversationsUseCase
    implements IUsecase<GetUserConversationsDTO, PaginatedResult<ConversationResponseDTO>>
{
    constructor(
        private readonly conversationRepository: IConversationRepository,
        private readonly chatMessageRepository: IChatMessageRepository,
        private readonly participantProfileLoader: IParticipantProfileLoader
    ) {}

    async execute(
        data: GetUserConversationsDTO
    ): Promise<PaginatedResult<ConversationResponseDTO>> {
        const result = await this.conversationRepository.findByParticipantUserId(
            data.userId,
            {
                contextType: data.contextType,
                page: data.page,
                limit: data.limit,
            }
        );

        const items = await Promise.all(
            result.items.map(async (conversation) => {
                const viewer = conversation.participants.find(
                    (p) => p.userId === data.userId
                );
                const [profiles, unreadCount] = await Promise.all([
                    this.participantProfileLoader.loadProfiles(conversation.participants),
                    this.chatMessageRepository.countUnreadMessages(
                        conversation.id!,
                        data.userId,
                        viewer?.lastReadAt
                    ),
                ]);

                return ChatMapper.toConversationDTO(conversation, {
                    participants: profiles,
                    unreadCount,
                    viewerRole: viewer?.role,
                });
            })
        );

        return {
            ...result,
            items,
        };
    }
}
