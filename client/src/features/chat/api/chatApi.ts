import { api } from "@/services/axios";
import type { PaginatedResponse } from "@/shared/dtos/PaginatedResponse";
import type {
    ChatContextType,
    ChatConversation,
    ChatMessage,
    GetConversationMessagesResponse,
    SendChatMessageDTO,
} from "../types/chat.types";

export const chatApi = {
    getOrCreateByContext: (contextType: ChatContextType, contextId: string) =>
        api.get<{ success: boolean; message: string; data: ChatConversation }>(
            `/chat/context/${contextType}/${contextId}`
        ),

    getUserConversations: (params?: {
        contextType?: ChatContextType;
        page?: number;
        limit?: number;
    }) => {
        const query = new URLSearchParams();
        if (params?.contextType) query.set("contextType", params.contextType);
        if (params?.page) query.set("page", String(params.page));
        if (params?.limit) query.set("limit", String(params.limit));
        const qs = query.toString();
        return api.get<{
            success: boolean;
            message: string;
            data: PaginatedResponse<ChatConversation>;
        }>(`/chat/conversations${qs ? `?${qs}` : ""}`);
    },

    getMessages: (
        conversationId: string,
        params?: { before?: string; limit?: number }
    ) => {
        const query = new URLSearchParams();
        if (params?.before) query.set("before", params.before);
        if (params?.limit) query.set("limit", String(params.limit));
        const qs = query.toString();
        return api.get<{
            success: boolean;
            message: string;
            data: GetConversationMessagesResponse;
        }>(`/chat/conversations/${conversationId}/messages${qs ? `?${qs}` : ""}`);
    },

    sendMessage: (conversationId: string, data: SendChatMessageDTO) =>
        api.post<{ success: boolean; message: string; data: ChatMessage }>(
            `/chat/conversations/${conversationId}/messages`,
            data
        ),

    markAsRead: (conversationId: string) =>
        api.patch<{
            success: boolean;
            message: string;
            data: { conversationId: string; readAt: string };
        }>(`/chat/conversations/${conversationId}/read`),
};
