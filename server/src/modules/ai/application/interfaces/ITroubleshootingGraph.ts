import { BaseMessage } from "@langchain/core/messages";
import { Decision } from "../../infrastructure/graph/nodes/decideNextAction";

export interface TroubleshootingGraphInput {
  messages: BaseMessage[];
}

export interface TroubleshootingGraphConfig {
  configurable: {
    thread_id: string;
  };
}

export interface TroubleshootingGraphResult {
  assistantResponse: string;
  nextAction: Decision | undefined;
  isResolved: boolean;
}

export interface ITroubleshootingGraph {
  invoke(
    input: TroubleshootingGraphInput,
    config: TroubleshootingGraphConfig
  ): Promise<TroubleshootingGraphResult>;
}