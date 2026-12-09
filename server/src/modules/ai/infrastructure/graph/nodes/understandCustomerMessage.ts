import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { TroubleshootingStateType } from "../state/TroubleshootingState";
import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { understandMessagePrompt } from "../../prompts/assistantPrompts";
import z from "zod";

const ExtractionSchema = z.object({
    appliance: z.string(),
    newSymptoms: z.array(z.string()),
    checkResult: z.object({
        check: z.string().optional(),
        result: z.string().optional(),
    }),
})


export const createUnderstandCustomerMessageNode = (model: ChatGoogleGenerativeAI) => {

    const extractor = model.withStructuredOutput(ExtractionSchema)

    return async (state: TroubleshootingStateType) => {

        const latestCustomerMessage = [...state.messages]
            .reverse()
            .find((message) => message.getType() === "human")
        
        if (!latestCustomerMessage) {
            return {}
        }

        const response = await extractor.invoke([
            new SystemMessage(
                understandMessagePrompt
            ),

            ...(state.assistantResponse ? [new AIMessage(state.assistantResponse)] : []),

            new HumanMessage(`
                Previously identified appliance: ${state.appliance ?? "Unknown"}

                Previously identified symptoms:
                ${JSON.stringify(state.symptoms)}

                Latest customer message:
                ${latestCustomerMessage.content}
            `),
        ])

        const newCheck =
            response.checkResult.check && response.checkResult.result
                ? [{
                    check: response.checkResult.check,
                    result: response.checkResult.result,
                }]
                : [];

        return {
            appliance: response.appliance || state.appliance,

            symptoms: [
                ...new Set([
                    ...state.symptoms,
                    ...response.newSymptoms,
                ]),
            ],

            checksPerformed: [
                ...state.checksPerformed,
                ...newCheck,
            ],
        };
    }
}