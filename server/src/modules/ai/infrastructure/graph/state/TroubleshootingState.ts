import { BaseMessage } from "@langchain/core/messages";
import { Annotation } from "@langchain/langgraph";
import { Decision } from "../nodes/decideNextAction";

export const troubleshootingState = Annotation.Root({
    messages: Annotation<BaseMessage[]>({
        reducer: (current, update) => current.concat(update),
        default:()=>[],
    }),
    assistantResponse: Annotation<string>({
        reducer: (_, update) => update,
        default: () => "",
    }),
    appliance: Annotation<string | undefined>({
        reducer: (_, update) => update,
        default:()=>undefined
    }),
    symptoms: Annotation<string[]>({
        reducer: (_, update) => update,
        default:()=>[]
    }),
    checksPerformed: Annotation<{ check: string; result: string }[]>({
        reducer: (_, update) => update,
        default: () => [],
    }),

    diagnosis: Annotation<string | undefined>({
        reducer: (_, update) => update,
        default: () => undefined,
    }),

    isResolved: Annotation<boolean>({
        reducer: (_, update) => update,
        default: () => false,
    }),
    nextAction: Annotation<Decision | undefined>({
        reducer: (_, update) => update,
        default: () => undefined,
    }),
})

export type TroubleshootingStateType = typeof troubleshootingState.State