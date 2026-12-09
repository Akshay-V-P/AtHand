import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { TroubleshootingStateType } from "../state/TroubleshootingState";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { handleResolvedPrompt } from "../../prompts/assistantPrompts";

export const createHandleResolvedNode = (model: ChatGoogleGenerativeAI) => {
    return async (state: TroubleshootingStateType) => {

        const response = await model.invoke([
            new SystemMessage(handleResolvedPrompt),
            new HumanMessage(`
                Appliance: ${state.appliance ?? "Unknown"}
                Symptoms: ${JSON.stringify(state.symptoms)}
                Checks performed: ${JSON.stringify(state.checksPerformed)}
                Diagnosis: ${state.diagnosis ?? "Not established"}
            `)
        ]);

        return {
            assistantResponse:
                typeof response.content === "string"
                    ? response.content
                    : "",
            isResolved: true
        };
    };
};