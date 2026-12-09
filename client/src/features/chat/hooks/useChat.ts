import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useAppSelector } from "@/hooks/storeHook";
import { uploadFileToS3 } from "@/services/imageService";
import { socket } from "@/shared/services/socket/socket";
import { chatApi } from "../api/chatApi";
import type {
    ChatAttachment,
    ChatContextType,
    ChatConversation,
    ChatConversationReadSocketPayload,
    ChatConversationUpdatedSocketPayload,
    ChatMessage,
    ChatMessageSentSocketPayload,
    ChatTypingSocketPayload,
} from "../types/chat.types";

export const chatQueryKeys = {
    all: ["chat"] as const,
    context: (contextType: ChatContextType, contextId: string) =>
        [...chatQueryKeys.all, "context", contextType, contextId] as const,
    messages: (conversationId: string) =>
        [...chatQueryKeys.all, "messages", conversationId] as const,
    list: (contextType?: ChatContextType) =>
        [...chatQueryKeys.all, "list", contextType ?? "ALL"] as const,
};

export interface UseChatOptions {
    contextType: ChatContextType;
    contextId: string;
    enabled?: boolean;
    isActive?: boolean;
}

const MESSAGES_PAGE_SIZE = 30;

function extractApiErrorMessage(error: unknown, fallback: string): string {
    if (error && typeof error === "object") {
        const maybeAxios = error as {
            response?: { data?: { message?: string } };
            message?: string;
        };
        if (maybeAxios.response?.data?.message) {
            return maybeAxios.response.data.message;
        }
        if (maybeAxios.message) {
            return maybeAxios.message;
        }
    }
    return fallback;
}

export function useChat({
    contextType,
    contextId,
    enabled = true,
    isActive = true,
}: UseChatOptions) {
    const queryClient = useQueryClient();
    const authUser = useAppSelector((state) => state.auth.user);
    const adminUser = useAppSelector((state) => state.admin.admin);
    const currentUserId = authUser?.id || adminUser?.id || "";

    const [olderMessagesByConv, setOlderMessagesByConv] = useState<
        Record<string, ChatMessage[]>
    >({});
    const [olderMetaByConv, setOlderMetaByConv] = useState<
        Record<string, { hasMore: boolean; nextCursor?: string }>
    >({});
    const [extraMessagesByConv, setExtraMessagesByConv] = useState<
        Record<string, ChatMessage[]>
    >({});
    const [isLoadingOlder, setIsLoadingOlder] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [typingUserIds, setTypingUserIds] = useState<string[]>([]);

    const lastTypingEmitRef = useRef<number>(0);
    const typingTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
        new Map()
    );
    const activeConversationIdRef = useRef<string | null>(null);

    const contextQueryKey = useMemo(
        () => chatQueryKeys.context(contextType, contextId),
        [contextType, contextId]
    );

    const conversationQuery = useQuery({
        queryKey: contextQueryKey,
        queryFn: async () => {
            const response = await chatApi.getOrCreateByContext(
                contextType,
                contextId
            );
            return response.data.data;
        },
        enabled: Boolean(enabled && contextId && currentUserId),
        staleTime: 15 * 1000,
    });

    const conversation = conversationQuery.data ?? null;
    const conversationId = conversation?.id ?? null;

    useEffect(() => {
        activeConversationIdRef.current = conversationId;
    }, [conversationId]);

    const messagesQuery = useQuery({
        queryKey: chatQueryKeys.messages(conversationId || ""),
        queryFn: async () => {
            const response = await chatApi.getMessages(conversationId!, {
                limit: MESSAGES_PAGE_SIZE,
            });
            return response.data.data;
        },
        enabled: Boolean(conversationId && enabled && isActive),
        staleTime: 0,
    });

    const markConversationRead = useCallback(
        async (targetConversationId: string) => {
            try {
                await chatApi.markAsRead(targetConversationId);
                queryClient.setQueryData<ChatConversation>(
                    contextQueryKey,
                    (prev) => (prev ? { ...prev, unreadCount: 0 } : prev)
                );
            } catch {
                // Non-blocking
            }
        },
        [contextQueryKey, queryClient]
    );

    useEffect(() => {
        if (conversationId && isActive && (conversation?.unreadCount ?? 0) > 0) {
            void markConversationRead(conversationId);
        }
    }, [conversationId, isActive, conversation?.unreadCount, markConversationRead]);

    const initialItems = useMemo(
        () => messagesQuery.data?.items ?? [],
        [messagesQuery.data?.items]
    );
    const olderItems = useMemo(
        () => (conversationId ? olderMessagesByConv[conversationId] ?? [] : []),
        [conversationId, olderMessagesByConv]
    );
    const extraItems = useMemo(
        () => (conversationId ? extraMessagesByConv[conversationId] ?? [] : []),
        [conversationId, extraMessagesByConv]
    );

    const messages = useMemo(() => {
        const merged = [...olderItems, ...initialItems];
        const byId = new Map<string, ChatMessage>();
        const byClientId = new Map<string, number>();
        const result: ChatMessage[] = [];

        const appendOrReplace = (msg: ChatMessage) => {
            if (msg.id && byId.has(msg.id)) {
                const idx = result.findIndex((item) => item.id === msg.id);
                if (idx >= 0) result[idx] = msg;
                byId.set(msg.id, msg);
                return;
            }
            if (msg.clientMessageId && byClientId.has(msg.clientMessageId)) {
                const idx = byClientId.get(msg.clientMessageId)!;
                result[idx] = msg;
                if (msg.id) byId.set(msg.id, msg);
                return;
            }
            const nextIndex = result.length;
            result.push(msg);
            if (msg.id) byId.set(msg.id, msg);
            if (msg.clientMessageId) byClientId.set(msg.clientMessageId, nextIndex);
        };

        for (const m of merged) appendOrReplace(m);
        for (const m of extraItems) appendOrReplace(m);

        return result;
    }, [olderItems, initialItems, extraItems]);

    const olderMeta = conversationId
        ? olderMetaByConv[conversationId]
        : undefined;
    const hasMore = olderMeta
        ? olderMeta.hasMore
        : messagesQuery.data?.hasMore ?? false;
    const nextCursor = olderMeta
        ? olderMeta.nextCursor
        : messagesQuery.data?.nextCursor;

    const loadOlderMessages = useCallback(async () => {
        if (!conversationId || !hasMore || !nextCursor || isLoadingOlder) return;
        try {
            setIsLoadingOlder(true);
            const response = await chatApi.getMessages(conversationId, {
                before: nextCursor,
                limit: MESSAGES_PAGE_SIZE,
            });
            const payload = response.data.data;
            setOlderMessagesByConv((prev) => {
                const currentOlder = prev[conversationId] ?? [];
                const existingIds = new Set(currentOlder.map((m) => m.id));
                const newlyLoaded = payload.items.filter(
                    (m) => !existingIds.has(m.id)
                );
                return {
                    ...prev,
                    [conversationId]: [...newlyLoaded, ...currentOlder],
                };
            });
            setOlderMetaByConv((prev) => ({
                ...prev,
                [conversationId]: {
                    hasMore: payload.hasMore,
                    nextCursor: payload.nextCursor,
                },
            }));
        } catch (error: unknown) {
            toast.error(
                extractApiErrorMessage(error, "Failed to load older messages")
            );
        } finally {
            setIsLoadingOlder(false);
        }
    }, [conversationId, hasMore, isLoadingOlder, nextCursor]);

    const { refetch: refetchMessages } = messagesQuery;

    // Join conversation room and listen to realtime events
    useEffect(() => {
        if (!conversationId || !enabled || !isActive) return;

        const timeoutsMap = typingTimeoutsRef.current;

        const joinRoom = () => {
            if (socket.connected) {
                socket.emit("chat:join", { conversationId });
            }
        };

        joinRoom();

        const handleIncomingMessage = (payload: ChatMessageSentSocketPayload) => {
            if (payload.conversationId !== activeConversationIdRef.current) {
                return;
            }

            const incoming = payload.message;
            setExtraMessagesByConv((prev) => {
                const list = prev[conversationId] ?? [];
                const matchIdx = list.findIndex(
                    (m) =>
                        m.id === incoming.id ||
                        (Boolean(incoming.clientMessageId) &&
                            m.clientMessageId === incoming.clientMessageId)
                );
                if (matchIdx >= 0) {
                    const next = [...list];
                    next[matchIdx] = incoming;
                    return { ...prev, [conversationId]: next };
                }
                return { ...prev, [conversationId]: [...list, incoming] };
            });

            if (incoming.senderId !== currentUserId) {
                setTypingUserIds((prev) =>
                    prev.filter((id) => id !== incoming.senderId)
                );
                void markConversationRead(conversationId);
            }
        };

        const handleConversationRead = (
            payload: ChatConversationReadSocketPayload
        ) => {
            if (payload.conversationId !== activeConversationIdRef.current) {
                return;
            }

            queryClient.setQueryData<ChatConversation>(contextQueryKey, (prev) => {
                if (!prev) return prev;
                return {
                    ...prev,
                    unreadCount:
                        payload.readByUserId === currentUserId
                            ? 0
                            : prev.unreadCount,
                    participants: prev.participants.map((p) =>
                        p.userId === payload.readByUserId
                            ? { ...p, lastReadAt: payload.readAt }
                            : p
                    ),
                };
            });
        };

        const handleTyping = (payload: ChatTypingSocketPayload) => {
            if (
                payload.conversationId !== activeConversationIdRef.current ||
                payload.userId === currentUserId
            ) {
                return;
            }

            const existingTimer = timeoutsMap.get(payload.userId);
            if (existingTimer) {
                clearTimeout(existingTimer);
                timeoutsMap.delete(payload.userId);
            }

            if (!payload.isTyping) {
                setTypingUserIds((prev) =>
                    prev.filter((id) => id !== payload.userId)
                );
                return;
            }

            setTypingUserIds((prev) =>
                prev.includes(payload.userId) ? prev : [...prev, payload.userId]
            );

            const timer = setTimeout(() => {
                setTypingUserIds((prev) =>
                    prev.filter((id) => id !== payload.userId)
                );
                timeoutsMap.delete(payload.userId);
            }, 3500);
            timeoutsMap.set(payload.userId, timer);
        };

        const handleConversationUpdated = (
            payload: ChatConversationUpdatedSocketPayload
        ) => {
            if (payload.conversationId !== activeConversationIdRef.current) {
                return;
            }

            queryClient.setQueryData<ChatConversation>(contextQueryKey, (prev) => {
                if (!prev) return prev;
                return {
                    ...prev,
                    status: payload.status,
                    isWritable: payload.isWritable,
                    metadata: payload.metadata ?? prev.metadata,
                };
            });
        };

        const handleOrderSync = (payload: { orderId?: string }) => {
            if (contextType === "ORDER" && payload?.orderId === contextId) {
                void queryClient.invalidateQueries({ queryKey: contextQueryKey });
            }
        };

        const handleReconnect = () => {
            joinRoom();
            void refetchMessages();
            void queryClient.invalidateQueries({ queryKey: contextQueryKey });
        };

        socket.on("chat:message:new", handleIncomingMessage);
        socket.on("chat:read", handleConversationRead);
        socket.on("chat:typing", handleTyping);
        socket.on("chat:conversation:updated", handleConversationUpdated);
        socket.on("order:sync", handleOrderSync);
        socket.on("connect", handleReconnect);

        return () => {
            if (socket.connected) {
                socket.emit("chat:typing", { conversationId, isTyping: false });
                socket.emit("chat:leave", { conversationId });
            }
            socket.off("chat:message:new", handleIncomingMessage);
            socket.off("chat:read", handleConversationRead);
            socket.off("chat:typing", handleTyping);
            socket.off("chat:conversation:updated", handleConversationUpdated);
            socket.off("order:sync", handleOrderSync);
            socket.off("connect", handleReconnect);

            for (const timer of timeoutsMap.values()) {
                clearTimeout(timer);
            }
            timeoutsMap.clear();
            setTypingUserIds([]);
        };
    }, [
        contextId,
        contextQueryKey,
        contextType,
        conversationId,
        currentUserId,
        enabled,
        isActive,
        markConversationRead,
        queryClient,
        refetchMessages,
    ]);

    const emitTyping = useCallback(
        (isTyping: boolean) => {
            if (!conversationId || !socket.connected || !conversation?.isWritable) {
                return;
            }
            const now = Date.now();
            if (isTyping && now - lastTypingEmitRef.current < 1500) {
                return;
            }
            lastTypingEmitRef.current = now;
            socket.emit("chat:typing", { conversationId, isTyping });
        },
        [conversation?.isWritable, conversationId]
    );

    const sendMessage = useCallback(
        async (input: { content: string; files?: File[] }) => {
            if (!conversationId || !conversation || !conversation.isWritable) {
                return;
            }

            const trimmedContent = input.content.trim();
            const files = input.files ?? [];
            if (!trimmedContent && files.length === 0) return;

            const clientMessageId =
                typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                    ? crypto.randomUUID()
                    : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

            const localPreviewAttachments: ChatAttachment[] = files.map((file) => ({
                key: "",
                fileName: file.name,
                mimeType: file.type,
                previewUrl: URL.createObjectURL(file),
            }));

            const optimisticMsg: ChatMessage = {
                id: clientMessageId,
                conversationId,
                senderId: currentUserId,
                senderRole: conversation.viewerRole || "CUSTOMER",
                messageType:
                    files.length > 0 && !trimmedContent ? "IMAGE" : "TEXT",
                content: trimmedContent,
                attachments:
                    localPreviewAttachments.length > 0
                        ? localPreviewAttachments
                        : undefined,
                clientMessageId,
                createdAt: new Date().toISOString(),
                optimisticStatus: "sending",
            };

            setExtraMessagesByConv((prev) => ({
                ...prev,
                [conversationId]: [...(prev[conversationId] ?? []), optimisticMsg],
            }));
            setIsSending(true);
            emitTyping(false);

            try {
                let uploadedAttachments:
                    | Array<{ key: string; fileName?: string; mimeType?: string }>
                    | undefined;

                if (files.length > 0) {
                    uploadedAttachments = await Promise.all(
                        files.map(async (file) => {
                            const key = await uploadFileToS3(file, "/chat/upload-url");
                            return {
                                key,
                                fileName: file.name,
                                mimeType: file.type,
                            };
                        })
                    );
                }

                const response = await chatApi.sendMessage(conversationId, {
                    content: trimmedContent,
                    messageType:
                        uploadedAttachments && !trimmedContent ? "IMAGE" : "TEXT",
                    attachments: uploadedAttachments,
                    clientMessageId,
                });

                const savedMessage = response.data.data;
                setExtraMessagesByConv((prev) => ({
                    ...prev,
                    [conversationId]: (prev[conversationId] ?? []).map((m) =>
                        m.clientMessageId === clientMessageId ||
                        m.id === savedMessage.id
                            ? savedMessage
                            : m
                    ),
                }));

                localPreviewAttachments.forEach((att) => {
                    if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
                });

                queryClient.setQueryData<ChatConversation>(
                    contextQueryKey,
                    (prev) =>
                        prev
                            ? {
                                  ...prev,
                                  lastMessage: {
                                      content:
                                          savedMessage.content || "Sent an image",
                                      senderId: savedMessage.senderId,
                                      senderRole: savedMessage.senderRole,
                                      messageType: savedMessage.messageType,
                                      createdAt: savedMessage.createdAt,
                                  },
                                  updatedAt: savedMessage.createdAt,
                              }
                            : prev
                );
            } catch (error: unknown) {
                setExtraMessagesByConv((prev) => ({
                    ...prev,
                    [conversationId]: (prev[conversationId] ?? []).map((m) =>
                        m.clientMessageId === clientMessageId
                            ? { ...m, optimisticStatus: "failed" }
                            : m
                    ),
                }));
                toast.error(
                    extractApiErrorMessage(error, "Failed to send message")
                );
            } finally {
                setIsSending(false);
            }
        },
        [
            contextQueryKey,
            conversation,
            conversationId,
            currentUserId,
            emitTyping,
            queryClient,
        ]
    );

    const typingParticipants = useMemo(() => {
        if (!conversation || typingUserIds.length === 0) return [];
        const idSet = new Set(typingUserIds);
        return conversation.participants.filter((p) => idSet.has(p.userId));
    }, [conversation, typingUserIds]);

    return {
        conversation,
        messages,
        currentUserId,
        hasMore,
        isLoadingConversation: conversationQuery.isLoading,
        isLoadingMessages: messagesQuery.isLoading,
        isLoadingOlder,
        isSending,
        typingParticipants,
        loadOlderMessages,
        sendMessage,
        emitTyping,
        refetchConversation: conversationQuery.refetch,
    };
}
