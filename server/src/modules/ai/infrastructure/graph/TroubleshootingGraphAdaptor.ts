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
    return this.graph.invoke(input, config);
  }
}