import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { IConversationRepository } from "../../domain/repositories/IConversationRepository";

export interface VerifyConversationAccessDTO {
    conversationId: string;
    userId: string;
}

export class VerifyConversationAccessUseCase
    implements IUsecase<VerifyConversationAccessDTO, boolean>
{
    constructor(private readonly conversationRepository: IConversationRepository) {}

    async execute(data: VerifyConversationAccessDTO): Promise<boolean> {
        const conversation = await this.conversationRepository.findById(
            data.conversationId
        );
        if (!conversation) return false;

        return conversation.participants.some((p) => p.userId === data.userId);
    }
}
