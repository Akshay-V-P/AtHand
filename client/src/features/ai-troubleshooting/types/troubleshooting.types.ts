export type TroubleshootingNextAction =
    | "ASK_QUESTION"
    | "SUGGEST_CHECK"
    | "RESOLVED"
    | "ESCALATE";

export interface SendTroubleshootingMessageRequest {
    message: string;
    sessionId: string;
}

export interface SendTroubleshootingMessageResponseData {
    sessionId: string;
    assistantResponse: string;
    nextAction: TroubleshootingNextAction;
    isResolved: boolean;
}

export interface SendTroubleshootingMessageResponse {
    success: boolean;
    data: SendTroubleshootingMessageResponseData;
}

export type TroubleshootingMessageRole = "customer" | "assistant";

export interface TroubleshootingMessage {
    id: string;
    role: TroubleshootingMessageRole;
    content: string;
    nextAction?: TroubleshootingNextAction;
    isResolved?: boolean;
    createdAt: string;
    status?: "sent" | "failed";
}

export interface TroubleshootingErrorState {
    message: string;
    isAuthError: boolean;
    failedText: string;
}
