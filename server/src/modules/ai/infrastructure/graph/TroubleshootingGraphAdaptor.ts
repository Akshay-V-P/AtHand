import { ITroubleshootingGraph } from "../../application/interfaces/ITroubleshootingGraph";
import { createTroubleshootingGraph } from "./TroubleshootingGraph";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

export class TroubleshootingGraphAdapter
  implements ITroubleshootingGraph
{
  private readonly graph;

  constructor(model: ChatGoogleGenerativeAI) {
    this.graph = createTroubleshootingGraph(model);
  }

  async invoke(input: any, config: any) {
    const result = await this.graph.invoke(input, config);

    return {
      assistantResponse: result.assistantResponse,
      nextAction: result.nextAction,
      isResolved: result.isResolved,
      appliance: result.appliance,
      symptoms: result.symptoms,
      checksPerformed: result.checksPerformed,
      diagnosis: result.diagnosis,
      
    };
  }
}