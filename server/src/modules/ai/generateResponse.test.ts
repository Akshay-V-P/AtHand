// import "dotenv/config";
// import { HumanMessage } from "@langchain/core/messages";
// import { createExtractorModel } from "./infrastructure/llm/GeminiProvider";
// import { createGenerateTroubleshootingResponse } from "./infrastructure/graph/nodes/generateTroubleshootingResponse";

// async function test() {
//     const model = createExtractorModel();

//     const generateResponse =
//         createGenerateTroubleshootingResponse(model);

//     const result = await generateResponse({
//         messages: [
//             new HumanMessage(
//                 "My refrigerator is running, but it isn't cooling. It also makes a clicking sound."
//             ),
//         ],
//         appliance: "refrigerator",
//         symptoms: ["not cooling", "clicking sound"],
//         checksPerformed: [],
//         diagnosis: undefined,
//         isResolved: false,
//         assistantResponse: "",
//     });

//     console.log(result);
// }

// test().catch(console.error);