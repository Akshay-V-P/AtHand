import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAppSelector } from "@/hooks/storeHook";
import { socket } from "@/shared/services/socket/socket";
import { chatApi } from "../api/chatApi";
import type {
    ChatContextType,
    ChatConversation,
    ChatConversationReadSocketPayload,
    ChatConversationUpdatedSocketPayload,
    ChatMessageSentSocketPayload,
} from "../types/chat.types";
import { chatQueryKeys } from "./useChat";

export function useChatSummary(
    contextType: ChatContextType,
    contextId: string | undefined,
    enabled: boolean = true
) {
    const queryClient = useQueryClient();
    const authUser = useAppSelector((state) => state.auth.user);
    const adminUser = useAppSelector((state) => state.admin.admin);
    const currentUserId = authUser?.id || adminUser?.id || "";

    const queryKey = chatQueryKeys.context(contextType, contextId || "");

    const query = useQuery({
        queryKey,
        queryFn: async () => {
            const response = await chatApi.getOrCreateByContext(
                contextType,
                contextId!
            );
            return response.data.data;
        },
        enabled: Boolean(enabled && contextId && currentUserId),
        staleTime: 30 * 1000,
    });

    useEffect(() => {
        if (!enabled || !contextId || !currentUserId) return;

        const handleMessageSent = (payload: ChatMessageSentSocketPayload) => {
            if (
                payload.contextType !== contextType ||
                payload.contextId !== contextId
            ) {
                return;
            }

            queryClient.setQueryData<ChatConversation>(queryKey, (prev) => {
                if (!prev) return prev;
                const isFromOther = payload.message.senderId !== currentUserId;
                return {
                    ...prev,
                    unreadCount: isFromOther
                        ? prev.unreadCount + 1
                        : prev.unreadCount,
                    lastMessage: {
                        content: payload.message.content || "Sent an image",
                        senderId: payload.message.senderId,
                        senderRole: payload.message.senderRole,
                        messageType: payload.message.messageType,
                        createdAt: payload.message.createdAt,
                    },
                    updatedAt: payload.message.createdAt,
                };
            });
        };

        const handleRead = (payload: ChatConversationReadSocketPayload) => {
            if (
                payload.contextType !== contextType ||
                payload.contextId !== contextId ||
                payload.readByUserId !== currentUserId
            ) {
                return;
            }

            queryClient.setQueryData<ChatConversation>(queryKey, (prev) =>
                prev ? { ...prev, unreadCount: 0 } : prev
            );
        };

        const handleConversationUpdated = (
            payload: ChatConversationUpdatedSocketPayload
        ) => {
            if (
                payload.contextType !== contextType ||
                payload.contextId !== contextId
            ) {
                return;
            }

            queryClient.setQueryData<ChatConversation>(queryKey, (prev) =>
                prev
                    ? {
                          ...prev,
                          status: payload.status,
                          isWritable: payload.isWritable,
                          metadata: payload.metadata ?? prev.metadata,
                      }
                    : prev
            );
        };

        socket.on("chat:message:new", handleMessageSent);
        socket.on("chat:read", handleRead);
        socket.on("chat:conversation:updated", handleConversationUpdated);

        return () => {
            socket.off("chat:message:new", handleMessageSent);
            socket.off("chat:read", handleRead);
            socket.off("chat:conversation:updated", handleConversationUpdated);
        };
    }, [contextId, contextType, currentUserId, enabled, queryClient, queryKey]);

    return {
        conversation: query.data ?? null,
        unreadCount: query.data?.unreadCount ?? 0,
        isLoading: query.isLoading,
    };
}
