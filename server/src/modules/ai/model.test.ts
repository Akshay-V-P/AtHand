import "dotenv/config";
import { createGeminiModel } from "./infrastructure/llm/GeminiProvider";

async function testGemini() {
  const model = createGeminiModel();

  const response = await model.invoke(
    "Explain what a refrigerator compressor does in two sentences."
  );

  console.log(response.content);
}

testGemini().catch(console.error);