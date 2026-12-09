import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { IChatMessageRepository } from "../../domain/repositories/IChatMessageRepository";
import { IConversationRepository } from "../../domain/repositories/IConversationRepository";
import { ChatContextResolverRegistry } from "../../infrastructure/resolvers/ChatContextResolverRegistry";
import {
    ConversationResponseDTO,
    GetOrCreateConversationDTO,
} from "../dtos/ChatDTOs";
import { ChatMapper } from "../mappers/ChatMapper";
import { IParticipantProfileLoader } from "../ports/IParticipantProfileLoader";

export class GetOrCreateConversationUseCase
    implements IUsecase<GetOrCreateConversationDTO, ConversationResponseDTO>
{
    constructor(
        private readonly conversationRepository: IConversationRepository,
        private readonly chatMessageRepository: IChatMessageRepository,
        private readonly contextResolverRegistry: ChatContextResolverRegistry,
        private readonly participantProfileLoader: IParticipantProfileLoader
    ) {}

    async execute(data: GetOrCreateConversationDTO): Promise<ConversationResponseDTO> {
        const resolver = this.contextResolverRegistry.getResolver(data.contextType);
        const context = await resolver.resolve(data.contextId, {
            userId: data.userId,
            roles: data.roles,
        });

        const { conversation: rawConversation } =
            await this.conversationRepository.createOrGetByContext({
                contextType: context.contextType,
                contextId: context.contextId,
                participants: context.participants,
                status: context.status,
                metadata: context.metadata,
            });

        const conversation =
            (await this.conversationRepository.syncParticipants(
                rawConversation.id!,
                context.participants,
                context.status,
                context.metadata
            )) || rawConversation;

        const viewerParticipant = conversation.participants.find(
            (p) => p.userId === data.userId
        );

        const [profiles, unreadCount] = await Promise.all([
            this.participantProfileLoader.loadProfiles(conversation.participants),
            this.chatMessageRepository.countUnreadMessages(
                conversation.id!,
                data.userId,
                viewerParticipant?.lastReadAt
            ),
        ]);

        return ChatMapper.toConversationDTO(conversation, {
            participants: profiles,
            unreadCount,
            viewerRole: context.requesterRole,
            isWritable: context.isWritable,
            title: context.title,
            subtitle: context.subtitle,
        });
    }
}
