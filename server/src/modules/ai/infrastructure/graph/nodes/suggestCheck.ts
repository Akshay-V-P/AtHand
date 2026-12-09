import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { TroubleshootingStateType } from "../state/TroubleshootingState";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { suggestCheckPrompt } from "../../prompts/assistantPrompts";

export const createSuggestCheckNode = (model: ChatGoogleGenerativeAI) => {
    return async (state: TroubleshootingStateType)=>{
        
        const suggestedCheck = await model.invoke([
            new SystemMessage(suggestCheckPrompt),
            new HumanMessage(`
                Current troubleshooting state:
                Appliance: ${state.appliance ?? "Unknown"}
                Symptoms: ${JSON.stringify(state.symptoms)}
                Checks performed: ${JSON.stringify(state.checksPerformed)}
                Current diagnosis: ${state.diagnosis ?? "Not established"}
                Is the problem resolved? ${state.isResolved}
            `)
        ])

        return {
            assistantResponse: typeof suggestedCheck.content === "string"? suggestedCheck.content : ""
        }
    }
}