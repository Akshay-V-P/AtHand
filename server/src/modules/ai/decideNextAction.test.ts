
import "dotenv/config";
import { createExtractorModel } from "./infrastructure/llm/GeminiProvider";
import { createDecideNextActionNode } from "./infrastructure/graph/nodes/decideNextAction";

async function testDecisionNode() {
    const model = createExtractorModel();

    const decideNextAction = createDecideNextActionNode(model);

    const result = await decideNextAction({
        messages: [],
        appliance: "refrigerator",
        symptoms: [
            "refrigerator is running",
            "refrigerator is not cooling"
        ],
        checksPerformed: [
            {
                check: "Checked temperature settings",
                result: "Temperature settings are correct"
            }
        ],
        diagnosis: undefined,
        isResolved: false,
        assistantResponse: "",
        nextAction: undefined
    });

    console.log("\n--- DECISION RESULT ---");
    console.log("Next action:", result.nextAction);
}

testDecisionNode().catch(console.error);
