import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { TroubleshootingStateType } from "../state/TroubleshootingState";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { escalatePrompt } from "../../prompts/assistantPrompts";

export const createEscalateNode = (model: ChatGoogleGenerativeAI) => {
    return async (state: TroubleshootingStateType) => {

        const response = await model.invoke([
            new SystemMessage(escalatePrompt),
            new HumanMessage(`
                Appliance: ${state.appliance ?? "Unknown"}
                Symptoms: ${JSON.stringify(state.symptoms)}
                Checks performed: ${JSON.stringify(state.checksPerformed)}
                Current diagnosis: ${state.diagnosis ?? "Not established"}
            `)
        ]);

        return {
            assistantResponse:
                typeof response.content === "string"
                    ? response.content
                    : ""
        };
    };
};