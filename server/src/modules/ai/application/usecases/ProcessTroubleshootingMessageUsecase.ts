import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import type { ITroubleshootingConversationRepository } from "../../domain/repositories/ITroubleshootingConversationRepository";
import type { ProcessTroubleshootingTurnDTO } from "../dtos/TroubleshootingConversationDTOs";
import type { SendTroubleshootingMessageResponse } from "../dtos/SentTroubleshootingMessageResponse";
import type { SendTroubleshootingMessageUsecase } from "./SentTroubleshootingMessageUsecase";

export class ProcessTroubleshootingMessageUsecase {
    constructor(
        private readonly sendTroubleshootingMessageUsecase: SendTroubleshootingMessageUsecase,
        private readonly conversationRepository: ITroubleshootingConversationRepository
    ) {}

    async execute(
        dto: ProcessTroubleshootingTurnDTO
    ): Promise<SendTroubleshootingMessageResponse> {
        const existing = await this.conversationRepository.findBySessionId(
            dto.sessionId
        );

        if (existing && existing.userId !== dto.userId) {
            throw new AppError(
                "You do not have access to this troubleshooting conversation",
                HttpStatus.FORBIDDEN
            );
        }

        const customerTimestamp = new Date();
        const result = await this.sendTroubleshootingMessageUsecase.execute({
            message: dto.message,
            sessionId: dto.sessionId,
        });
        const assistantTimestamp = new Date();
        console.log("AI RESULT:", JSON.stringify(result, null, 2));
        console.log("ASSISTANT RESPONSE:", JSON.stringify(result.assistantResponse));

        await this.conversationRepository.appendTurn({
            userId: dto.userId,
            sessionId: dto.sessionId,
            customerMessage: {
                role: "customer",
                content: dto.message,
                timestamp: customerTimestamp,
            },
            assistantMessage: {
                role: "assistant",
                content: result.assistantResponse,
                nextAction: result.nextAction,
                isResolved: result.isResolved,
                timestamp: assistantTimestamp,
            },
            lastAction: result.nextAction ?? null,
            isResolved: Boolean(result.isResolved),
            isEscalated: result.nextAction === "ESCALATE",
            serviceRequestDraft: result.serviceRequestDraft,
        });

        return result;
    }
}
