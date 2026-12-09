import { ChatGoogleGenerativeAI } from "@langchain/google-genai"

export const createExtractorModel = () => {
    const apiKey = process.env.GEMINI_API_KEY
    const model = process.env.GEMINI_EXTRACTOR_MODEL

    if (!apiKey) throw new Error("GEMINI_API_KEY is missing")
    if (!model) throw new Error("GEMINI_MODEL is missing")
    
    return new ChatGoogleGenerativeAI({
        apiKey,
        model,
        temperature:0.3
    })
}