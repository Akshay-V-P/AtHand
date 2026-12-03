import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { z } from "zod";
import {
    IServiceRequestDraftGenerator,
    ServiceRequestDraftGenerationInput,
} from "../../application/interfaces/IServiceRequestDraftGenerator";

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
            new SystemMessage(`
You prepare service request drafts for a repair marketplace.

Use the troubleshooting information to create:
1. A concise service request title.
2. A clear description of the customer's problem and troubleshooting already performed.
3. The most appropriate category from the supplied category list.

Rules:
- Only use the supplied category names.
- Return the exact category name from the list.
- If no category is appropriate, return null.
- Never invent product brands, models, symptoms, or completed checks.
- Do not claim a diagnosis unless one is explicitly provided.
- Write the description so a professional technician can understand the problem.
- Do not include assumptions about the cause of the problem.
- Describe only the customer's reported symptoms and checks performed.
- Only use the supplied category names.
- Return the exact category name from the list.
- If no category is appropriate, return an empty string for categoryName.
`),
            new HumanMessage(JSON.stringify(input)),
        ]);
    }
}