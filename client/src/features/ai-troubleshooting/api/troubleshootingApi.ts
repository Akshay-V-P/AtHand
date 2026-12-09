import { api } from "@/services/axios";
import type {
    SendTroubleshootingMessageRequest,
    SendTroubleshootingMessageResponse,
    SubmitTroubleshootingServiceRequestPayload,
    SubmitTroubleshootingServiceRequestResult,
    TroubleshootingConversationDetail,
    TroubleshootingConversationSummary,
    UpdateTroubleshootingDraftPayload,
} from "../types/troubleshooting.types";

export const troubleshootingApi = {
    sendMessage: (payload: SendTroubleshootingMessageRequest) =>
        api.post<SendTroubleshootingMessageResponse>(
            "/ai/troubleshooting/messages",
            payload
        ),

    listConversations: () =>
        api.get<{
            success: boolean;
            message: string;
            data: TroubleshootingConversationSummary[];
        }>("/ai/troubleshooting/conversations"),

    getConversation: (sessionId: string) =>
        api.get<{
            success: boolean;
            message: string;
            data: TroubleshootingConversationDetail;
        }>(`/ai/troubleshooting/conversations/${encodeURIComponent(sessionId)}`),

    updateDraft: (
        sessionId: string,
        payload: UpdateTroubleshootingDraftPayload
    ) =>
        api.patch<{
            success: boolean;
            message: string;
            data: TroubleshootingConversationDetail;
        }>(
            `/ai/troubleshooting/conversations/${encodeURIComponent(sessionId)}/draft`,
            payload
        ),

    submitServiceRequest: (
        sessionId: string,
        payload: SubmitTroubleshootingServiceRequestPayload
    ) =>
        api.post<{
            success: boolean;
            message: string;
            data: SubmitTroubleshootingServiceRequestResult;
        }>(
            `/ai/troubleshooting/conversations/${encodeURIComponent(sessionId)}/service-request`,
            payload
        ),
};
