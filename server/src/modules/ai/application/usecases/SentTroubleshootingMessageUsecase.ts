import { HumanMessage } from "@langchain/core/messages";
import { ITroubleshootingGraph } from "../interfaces/ITroubleshootingGraph";
import { GenerateServiceRequestDraftUsecase } from "./GenerateServiceRequestDraftUsecase";
import { SendTroubleshootingMessageResponse } from "../dtos/SentTroubleshootingMessageResponse";
import { SendTroubleshootingMessageDTO } from "../dtos/SentTroubleshootingMessageDTO";

export class SendTroubleshootingMessageUsecase {
    constructor(
        private readonly troubleshootingGraph: ITroubleshootingGraph,
        private readonly generateServiceRequestDraftUsecase: GenerateServiceRequestDraftUsecase
    ) {}

    async execute(data: SendTroubleshootingMessageDTO) {
        const result = await this.troubleshootingGraph.invoke(
            {
                messages: [new HumanMessage(data.message)],
            },
            {
                configurable: {
                    thread_id: data.sessionId,
                },
            }
        );

        const response: SendTroubleshootingMessageResponse = {
            sessionId: data.sessionId,
            assistantResponse: result.assistantResponse,
            nextAction: result.nextAction,
            isResolved: result.isResolved,
        };

        if (result.nextAction === "ESCALATE") {
            response.serviceRequestDraft =
                await this.generateServiceRequestDraftUsecase.execute({
                    appliance: result.appliance,
                    symptoms: result.symptoms,
                    checksPerformed: result.checksPerformed,
                    diagnosis: result.diagnosis,
                });
        }

        return response;
    }
}