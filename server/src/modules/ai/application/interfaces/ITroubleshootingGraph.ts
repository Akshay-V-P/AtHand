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

  symptoms: string[];
  checksPerformed: {
    check: string;
    result: string;
  }[];

  diagnosis: string | undefined;
  appliance: string | undefined;
}
export interface ITroubleshootingGraph {
  invoke(
    input: TroubleshootingGraphInput,
    config: TroubleshootingGraphConfig
  ): Promise<TroubleshootingGraphResult>;
}