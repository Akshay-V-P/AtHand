import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createUnderstandCustomerMessageNode } from "./nodes/understandCustomerMessage";
import { END, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { troubleshootingState } from "./state/TroubleshootingState";
import { createDecideNextActionNode } from "./nodes/decideNextAction";
import { routeNextAction } from "./route/routeNextAction";
import { createAskQuestionNode } from "./nodes/askQuestion";
import { createSuggestCheckNode } from "./nodes/suggestCheck";
import { createHandleResolvedNode } from "./nodes/handleResolved";
import { createEscalateNode } from "./nodes/escalate";

export const createTroubleshootingGraph = (
    model:ChatGoogleGenerativeAI
) => {
    const understandCustomerMessage = createUnderstandCustomerMessageNode(model)
    const decideNextAction = createDecideNextActionNode(model)
    const askQuestion = createAskQuestionNode(model)
    const suggestCheck = createSuggestCheckNode(model)
    const handleResolved = createHandleResolvedNode(model)
    const escalate = createEscalateNode(model)

    const checkpointer = new MemorySaver()

    const graph = new StateGraph(troubleshootingState)
        .addNode("understandCustomerMessage", understandCustomerMessage)
        .addNode("decideNextAction", decideNextAction)
        .addNode("askQuestion", askQuestion)
        .addNode("suggestCheck", suggestCheck)
        .addNode("handleResolved", handleResolved)
        .addNode("escalate", escalate)
        .addEdge(START, "understandCustomerMessage")
        .addEdge("understandCustomerMessage", "decideNextAction")
        .addConditionalEdges("decideNextAction", routeNextAction, {
            askQuestion: "askQuestion",
            suggestCheck: "suggestCheck",
            handleResolved: "handleResolved",
            escalate: "escalate"
        })
        .addEdge("handleResolved", END)
        .addEdge("escalate", END)
        .addEdge("askQuestion", END)
        .addEdge("suggestCheck", END)
    
    return graph.compile({checkpointer})
}