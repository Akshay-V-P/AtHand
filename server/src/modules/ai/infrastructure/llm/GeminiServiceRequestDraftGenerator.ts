import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { z } from "zod";
import {
    IServiceRequestDraftGenerator,
    ServiceRequestDraftGenerationInput,
} from "../../application/interfaces/IServiceRequestDraftGenerator";
import { geminiServiceRequestDraftPrompt } from "../prompts/assistantPrompts";

const DraftSchema = z.object({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    categoryName: z.string().trim(),
});

export class GeminiServiceRequestDraftGenerator
    implements IServiceRequestDraftGenerator {

    constructor(
        private readonly model: ChatGoogleGenerativeAI
    ) {}

    async generate(
        input: ServiceRequestDraftGenerationInput
    ) {
        const structuredModel = this.model.withStructuredOutput(DraftSchema);

        return structuredModel.invoke([
            new SystemMessage(geminiServiceRequestDraftPrompt),
            new HumanMessage(JSON.stringify(input)),
        ]);
    }
}