import { HumanMessage } from "@langchain/core/messages";
import { ITroubleshootingGraph } from "../interfaces/ITroubleshootingGraph";
import { SendTroubleshootingMessageDTO } from "../dtos/SentTroubleshootingMessageDTO";

export class SendTroubleshootingMessageUsecase {
  constructor(
    private readonly troubleshootingGraph: ITroubleshootingGraph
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

    return {
      sessionId: data.sessionId,
      assistantResponse: result.assistantResponse,
      nextAction: result.nextAction,
      isResolved: result.isResolved,
    };
  }
}