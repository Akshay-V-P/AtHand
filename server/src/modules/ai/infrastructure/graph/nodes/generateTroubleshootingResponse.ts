import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { TroubleshootingStateType } from "../state/TroubleshootingState";
import z from "zod";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { troubleshootingResponsePrompt } from "../../prompts/assistantPrompts";

const ResponseSchema = z.object({
    response: z.string(),
    action: z.enum([
        "ASK_QUESTION",
        "SUGGEST_CHECK",
        "ESCALATE"
    ]),
});

export const createGenerateTroubleshootingResponse = (model: ChatGoogleGenerativeAI) => {

    const generator = model.withStructuredOutput(ResponseSchema)

    return async (state: TroubleshootingStateType) => {
        
        const response = await generator.invoke([
            new SystemMessage(troubleshootingResponsePrompt),
            new HumanMessage(`
                Current troubleshooting state:

                Appliance: ${state.appliance ?? "Unknown"}

                Symptoms:
                ${JSON.stringify(state.symptoms)}

                Checks performed:
                ${JSON.stringify(state.checksPerformed)}

                Current diagnosis:
                ${state.diagnosis ?? "Not established"}

                Is resolved:
                ${state.isResolved}
            `)
        ])

        return {
            assistantResponse:response.response
        }
    }
}