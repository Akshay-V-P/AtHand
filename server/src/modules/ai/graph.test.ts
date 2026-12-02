import "dotenv/config";
import { HumanMessage } from "@langchain/core/messages";
import { createTroubleshootingGraph } from "./infrastructure/graph/TroubleshootingGraph";
import { createExtractorModel } from "./infrastructure/llm/GeminiProvider";

async function testEscalation() {
    const model = createExtractorModel();
    const graph = createTroubleshootingGraph(model);

    const config = {
        configurable: {
            thread_id: "refrigerator-escalation-test-001",
        },
    };

    // Turn 1: Customer reports a potentially dangerous problem
    const firstResult = await graph.invoke(
        {
            messages: [
                new HumanMessage(
                    "My refrigerator is not cooling."
                ),
            ],
        },
        config
    );

    console.log("\n--- FIRST RESPONSE ---");
    console.log("Appliance:", firstResult.appliance);
    console.log("Symptoms:", firstResult.symptoms);
    console.log("Assistant:", firstResult.assistantResponse);
    console.log("Check performed:", firstResult.checksPerformed)
    console.log("Next action:", firstResult.nextAction);

    // Turn 2: Customer confirms the safety issue
    const secondResult = await graph.invoke(
        {
            messages: [
                new HumanMessage(
                    "Yes, i can hear the it running."
                ),
            ],
        },
        config
    );

    console.log("\n--- SECOND RESPONSE ---");
    console.log("Appliance:", secondResult.appliance);
    console.log("Symptoms:", secondResult.symptoms);
    console.log("Assistant:", secondResult.assistantResponse);
    console.log("checks preformed:", secondResult.checksPerformed)
    console.log("Next action:", secondResult.nextAction);
}

testEscalation().catch(console.error);