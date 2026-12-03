import { useCallback, useRef, useState } from "react";
import { troubleshootingApi } from "../api/troubleshootingApi";
import type {
    TroubleshootingErrorState,
    TroubleshootingMessage,
} from "../types/troubleshooting.types";

function createUniqueId(prefix = "ts"): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseTroubleshootingError(error: unknown): {
    message: string;
    isAuthError: boolean;
} {
    if (error && typeof error === "object") {
        const axiosErr = error as {
            response?: { status?: number; data?: { message?: string } };
            message?: string;
        };
        const status = axiosErr.response?.status;

        if (status === 401) {
            return {
                message:
                    "Please log in to use At.Hand AI troubleshooting. Your message is saved so you can retry once signed in.",
                isAuthError: true,
            };
        }

        if (axiosErr.response?.data?.message) {
            return {
                message: axiosErr.response.data.message,
                isAuthError: false,
            };
        }

        if (axiosErr.message) {
            return {
                message: axiosErr.message,
                isAuthError: false,
            };
        }
    }

    return {
        message:
            "Something went wrong while contacting At.Hand AI. Please try again.",
        isAuthError: false,
    };
}

interface InternalErrorState extends TroubleshootingErrorState {
    failedMessageId: string;
}

export function useTroubleshootingChat() {
    const [messages, setMessages] = useState<TroubleshootingMessage[]>([]);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<InternalErrorState | null>(null);

    const sessionIdRef = useRef<string | null>(null);
    const isSendingRef = useRef(false);
    const conversationEpochRef = useRef(0);

    const dispatchMessage = useCallback(
        async (text: string, existingFailedMessageId?: string) => {
            const trimmed = text.trim();
            if (!trimmed || isSendingRef.current) {
                return false;
            }

            isSendingRef.current = true;
            setIsLoading(true);
            setError(null);

            const currentEpoch = conversationEpochRef.current;

            if (!sessionIdRef.current) {
                const newSessionId = createUniqueId("session");
                sessionIdRef.current = newSessionId;
                setSessionId(newSessionId);
            }
            const activeSessionId = sessionIdRef.current;

            const customerMessageId =
                existingFailedMessageId ?? createUniqueId("msg");

            if (existingFailedMessageId) {
                setMessages((prev) =>
                    prev.map((msg) =>
                        msg.id === existingFailedMessageId
                            ? { ...msg, status: "sent" }
                            : msg
                    )
                );
            } else {
                const customerMessage: TroubleshootingMessage = {
                    id: customerMessageId,
                    role: "customer",
                    content: trimmed,
                    createdAt: new Date().toISOString(),
                    status: "sent",
                };
                setMessages((prev) => [...prev, customerMessage]);
            }

            try {
                const response = await troubleshootingApi.sendMessage({
                    message: trimmed,
                    sessionId: activeSessionId,
                });

                if (conversationEpochRef.current !== currentEpoch) {
                    return false;
                }

                const payload = response.data?.data;
                if (!response.data?.success || !payload) {
                    throw new Error("Invalid response from troubleshooting service.");
                }

                if (payload.sessionId && payload.sessionId !== sessionIdRef.current) {
                    sessionIdRef.current = payload.sessionId;
                    setSessionId(payload.sessionId);
                }

                const assistantMessage: TroubleshootingMessage = {
                    id: createUniqueId("ai"),
                    role: "assistant",
                    content: payload.assistantResponse,
                    nextAction: payload.nextAction,
                    isResolved: payload.isResolved,
                    createdAt: new Date().toISOString(),
                    status: "sent",
                };

                setMessages((prev) => [...prev, assistantMessage]);
                return true;
            } catch (err: unknown) {
                if (conversationEpochRef.current !== currentEpoch) {
                    return false;
                }

                const parsed = parseTroubleshootingError(err);
                setMessages((prev) =>
                    prev.map((msg) =>
                        msg.id === customerMessageId
                            ? { ...msg, status: "failed" }
                            : msg
                    )
                );
                setError({
                    message: parsed.message,
                    isAuthError: parsed.isAuthError,
                    failedText: trimmed,
                    failedMessageId: customerMessageId,
                });
                return false;
            } finally {
                if (conversationEpochRef.current === currentEpoch) {
                    isSendingRef.current = false;
                    setIsLoading(false);
                }
            }
        },
        []
    );

    const sendMessage = useCallback(
        (text: string) => dispatchMessage(text),
        [dispatchMessage]
    );

    const retryLastMessage = useCallback(async () => {
        if (!error || isSendingRef.current) {
            return false;
        }
        return dispatchMessage(error.failedText, error.failedMessageId);
    }, [dispatchMessage, error]);

    const startNewSession = useCallback(() => {
        conversationEpochRef.current += 1;
        isSendingRef.current = false;
        sessionIdRef.current = null;
        setSessionId(null);
        setMessages([]);
        setError(null);
        setIsLoading(false);
    }, []);

    const latestNextAction =
        [...messages]
            .reverse()
            .find((msg) => msg.role === "assistant" && msg.nextAction)
            ?.nextAction ?? null;

    return {
        messages,
        sessionId,
        isLoading,
        error,
        latestNextAction,
        sendMessage,
        retryLastMessage,
        startNewSession,
    };
}
