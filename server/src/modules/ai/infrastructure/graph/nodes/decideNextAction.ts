import { ChatGoogleGenerativeAI } from "@langchain/google-genai"
import { TroubleshootingStateType } from "../state/TroubleshootingState"
import z from "zod"
import { HumanMessage, SystemMessage } from "@langchain/core/messages"
import { decisionMakerSystemPrompt } from "../../prompts/assistantPrompts"

export type Decision = 
    | "ASK_QUESTION"
    | "SUGGEST_CHECK"
    | "RESOLVED"
    | "ESCALATE"

const DecisionResponseSchema = z.object({
    nextAction: z.enum([
        "ASK_QUESTION",
        "SUGGEST_CHECK",
        "RESOLVED",
        "ESCALATE"
    ])
})

export const createDecideNextActionNode = (model: ChatGoogleGenerativeAI) => {

    const decider = model.withStructuredOutput(DecisionResponseSchema)

    return async (state: TroubleshootingStateType) => {
        
        const response = await decider.invoke([
            new SystemMessage(decisionMakerSystemPrompt),
            new HumanMessage(`
                Current troubleshooting state:

                Appliance: ${state.appliance ?? "Unknown"}

                Symptoms:
                ${JSON.stringify(state.symptoms)}

                Checks performed:
                ${JSON.stringify(state.checksPerformed)}

                Diagnosis:
                ${state.diagnosis ?? "Not established"}

                Is resolved:
                ${state.isResolved}

                Latest customer message:
                ${[...state.messages]
                    .reverse()
                    .find((message) => message.getType() === "human")?.content ?? "None"}
                `)
        ])
        
        return {
            nextAction: response.nextAction 
        }
    } 
}