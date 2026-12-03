import type { TroubleshootingConversationSummary } from "../../domain/entities/TroubleshootingConversation";
import type { ITroubleshootingConversationRepository } from "../../domain/repositories/ITroubleshootingConversationRepository";

export class ListTroubleshootingConversationsUsecase {
    constructor(
        private readonly conversationRepository: ITroubleshootingConversationRepository
    ) {}

    async execute(
        userId: string
    ): Promise<TroubleshootingConversationSummary[]> {
        return this.conversationRepository.findSummariesByUserId(userId);
    }
}
