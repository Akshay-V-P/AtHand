import { AppError } from "../../../../shared/errors/AppError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import type { TroubleshootingConversation } from "../../domain/entities/TroubleshootingConversation";
import type { ITroubleshootingConversationRepository } from "../../domain/repositories/ITroubleshootingConversationRepository";

export class GetTroubleshootingConversationUsecase {
    constructor(
        private readonly conversationRepository: ITroubleshootingConversationRepository
    ) {}

    async execute(
        sessionId: string,
        userId: string
    ): Promise<TroubleshootingConversation> {
        const conversation =
            await this.conversationRepository.findBySessionId(sessionId);

        if (!conversation) {
            throw new NotFoundError("Troubleshooting conversation not found");
        }

        if (conversation.userId !== userId) {
            throw new AppError(
                "You do not have access to this troubleshooting conversation",
                HttpStatus.FORBIDDEN
            );
        }

        return conversation;
    }
}
