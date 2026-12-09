import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { TroubleshootingStateType } from "../state/TroubleshootingState";
import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { askQuestionPrompt } from "../../prompts/assistantPrompts";

export const createAskQuestionNode = (model:ChatGoogleGenerativeAI) => {
    
    return async (state: TroubleshootingStateType) => {
        const question = await model.invoke([
            new SystemMessage(askQuestionPrompt),
            ...(state.assistantResponse ? [new AIMessage(state.assistantResponse)] : []), 
            new HumanMessage(`
                Current troubleshooting state:

                Appliance:
                ${state.appliance ?? "Unknown"}

                Symptoms:
                ${JSON.stringify(state.symptoms)}

                Checks performed:
                ${JSON.stringify(state.checksPerformed)}

                Current diagnosis:
                ${state.diagnosis ?? "Not established"}

                Is the problem resolved?
                ${state.isResolved}
            `)
        ])


        return {
            assistantResponse: typeof question.content === "string"? question.content : ""
        }
    }
}