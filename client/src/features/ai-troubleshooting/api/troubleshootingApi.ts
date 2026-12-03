import { api } from "@/services/axios";
import type {
    SendTroubleshootingMessageRequest,
    SendTroubleshootingMessageResponse,
} from "../types/troubleshooting.types";

export const troubleshootingApi = {
    sendMessage: (payload: SendTroubleshootingMessageRequest) =>
        api.post<SendTroubleshootingMessageResponse>(
            "/ai/troubleshooting/messages",
            payload
        ),
};
