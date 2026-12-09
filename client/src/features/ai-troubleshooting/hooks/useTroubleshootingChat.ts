import { useCallback, useEffect, useRef, useState } from "react";
import { useAppSelector } from "@/hooks/storeHook";
import { troubleshootingApi } from "../api/troubleshootingApi";
import type {
    ServiceRequestDraftDTO,
    SubmitTroubleshootingServiceRequestPayload,
    TroubleshootingConversationDetail,
    TroubleshootingConversationSummary,
    TroubleshootingDraftFormState,
    TroubleshootingErrorState,
    TroubleshootingMessage,
    TroubleshootingSubmissionStatus,
} from "../types/troubleshooting.types";

const SESSION_STORAGE_PREFIX = "athand_ai_troubleshooting_session";

function getStorageKey(userId?: string | null): string | null {
    return userId ? `${SESSION_STORAGE_PREFIX}:${userId}` : null;
}

function readStoredSessionId(userId?: string | null): string | null {
    if (typeof window === "undefined") return null;
    const key = getStorageKey(userId);
    if (!key) return null;
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
}

function writeStoredSessionId(
    userId: string | null | undefined,
    sessionId: string | null
): void {
    if (typeof window === "undefined") return;
    const key = getStorageKey(userId);
    if (!key) return;
    try {
        if (sessionId) {
            window.localStorage.setItem(key, sessionId);
        } else {
            window.localStorage.removeItem(key);
        }
    } catch {
        // Ignore storage quota / privacy mode errors
    }
}

function createUniqueId(prefix = "ts"): string {
    if (
        typeof crypto !== "undefined" &&
        typeof crypto.randomUUID === "function"
    ) {
        return crypto.randomUUID();
    }
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseTroubleshootingError(error: unknown): {
    message: string;
    isAuthError: boolean;
    statusCode?: number;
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
                statusCode: 401,
            };
        }

        if (axiosErr.response?.data?.message) {
            return {
                message: axiosErr.response.data.message,
                isAuthError: false,
                statusCode: status,
            };
        }

        if (axiosErr.message) {
            return {
                message: axiosErr.message,
                isAuthError: false,
                statusCode: status,
            };
        }
    }

    return {
        message:
            "Something went wrong while contacting At.Hand AI. Please try again.",
        isAuthError: false,
    };
}

function mapConversationMessages(
    detail: TroubleshootingConversationDetail
): TroubleshootingMessage[] {
    return (detail.messages ?? []).map((msg, index) => ({
        id: `${detail.sessionId}-${index}-${msg.timestamp}`,
        role: msg.role,
        content: msg.content,
        nextAction: msg.nextAction,
        isResolved: msg.isResolved,
        createdAt: msg.timestamp,
        status: "sent",
    }));
}

interface InternalErrorState extends TroubleshootingErrorState {
    failedMessageId: string;
}

export function useTroubleshootingChat() {
    const userId = useAppSelector((state) => state.auth.user?.id ?? null);
    const isAuthenticated = useAppSelector(
        (state) => state.auth.isAuthenticated
    );
    const isAuthLoading = useAppSelector((state) => state.auth.isLoading);

    const [messages, setMessages] = useState<TroubleshootingMessage[]>([]);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingConversation, setIsLoadingConversation] = useState(false);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [conversations, setConversations] = useState<
        TroubleshootingConversationSummary[]
    >([]);

    const [isEscalated, setIsEscalated] = useState(false);
    const [serviceRequestDraft, setServiceRequestDraft] =
        useState<ServiceRequestDraftDTO | null>(null);
    const [draftFormState, setDraftFormState] =
        useState<TroubleshootingDraftFormState | null>(null);
    const [submissionStatus, setSubmissionStatus] =
        useState<TroubleshootingSubmissionStatus>("NONE");
    const [serviceRequestId, setServiceRequestId] = useState<string | null>(
        null
    );
    const [submittedAt, setSubmittedAt] = useState<string | null>(null);
    const [isSavingDraft, setIsSavingDraft] = useState(false);
    const [isSubmittingDraft, setIsSubmittingDraft] = useState(false);
    const [draftError, setDraftError] = useState<string | null>(null);

    const [error, setError] = useState<InternalErrorState | null>(null);

    const sessionIdRef = useRef<string | null>(null);
    const isSendingRef = useRef(false);
    const isSubmittingDraftRef = useRef(false);
    const conversationEpochRef = useRef(0);
    const hydratedUserRef = useRef<string | null>(null);

    const applyConversationDetail = useCallback(
        (detail: TroubleshootingConversationDetail) => {
            sessionIdRef.current = detail.sessionId;
            setSessionId(detail.sessionId);
            setMessages(mapConversationMessages(detail));
            setIsEscalated(Boolean(detail.isEscalated));
            setServiceRequestDraft(detail.serviceRequestDraft ?? null);
            setDraftFormState(detail.draftFormState ?? null);
            setSubmissionStatus(detail.submissionStatus ?? "NONE");
            setServiceRequestId(detail.serviceRequestId ?? null);
            setSubmittedAt(detail.submittedAt ?? null);
            setError(null);
            setDraftError(null);
            writeStoredSessionId(userId, detail.sessionId);
        },
        [userId]
    );

    const refreshConversations = useCallback(async () => {
        if (!isAuthenticated || !userId) {
            setConversations([]);
            return;
        }
        try {
            setIsLoadingHistory(true);
            const response = await troubleshootingApi.listConversations();
            if (response.data?.success && Array.isArray(response.data.data)) {
                setConversations(response.data.data);
            }
        } catch {
            // Non-blocking history refresh
        } finally {
            setIsLoadingHistory(false);
        }
    }, [isAuthenticated, userId]);

    const selectConversation = useCallback(
        async (targetSessionId: string) => {
            if (!targetSessionId || isSendingRef.current) return false;
            const currentEpoch = ++conversationEpochRef.current;

            try {
                setIsLoadingConversation(true);
                setError(null);
                setDraftError(null);
                const response =
                    await troubleshootingApi.getConversation(targetSessionId);
                if (conversationEpochRef.current !== currentEpoch) {
                    return false;
                }
                if (response.data?.success && response.data.data) {
                    applyConversationDetail(response.data.data);
                    return true;
                }
                return false;
            } catch (err: unknown) {
                if (conversationEpochRef.current !== currentEpoch) {
                    return false;
                }
                const parsed = parseTroubleshootingError(err);
                if (parsed.statusCode === 404 || parsed.statusCode === 403) {
                    writeStoredSessionId(userId, null);
                }
                setDraftError(parsed.message);
                return false;
            } finally {
                if (conversationEpochRef.current === currentEpoch) {
                    setIsLoadingConversation(false);
                }
            }
        },
        [applyConversationDetail, userId]
    );

    // Hydrate history and restore persisted active session on load / auth ready
    useEffect(() => {
        if (isAuthLoading) return;

        if (!isAuthenticated || !userId) {
            hydratedUserRef.current = null;
            return;
        }

        if (hydratedUserRef.current === userId) return;
        hydratedUserRef.current = userId;

        void refreshConversations();

        const storedSessionId = readStoredSessionId(userId);
        if (storedSessionId && !sessionIdRef.current) {
            void selectConversation(storedSessionId);
        }
    }, [
        isAuthLoading,
        isAuthenticated,
        refreshConversations,
        selectConversation,
        userId,
    ]);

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
                writeStoredSessionId(userId, newSessionId);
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
                    throw new Error(
                        "Invalid response from troubleshooting service."
                    );
                }

                if (
                    payload.sessionId &&
                    payload.sessionId !== sessionIdRef.current
                ) {
                    sessionIdRef.current = payload.sessionId;
                    setSessionId(payload.sessionId);
                    writeStoredSessionId(userId, payload.sessionId);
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

                if (payload.nextAction === "ESCALATE") {
                    setIsEscalated(true);
                    if (payload.serviceRequestDraft) {
                        setServiceRequestDraft((prevDraft) =>
                            prevDraft ? prevDraft : payload.serviceRequestDraft!
                        );
                        setSubmissionStatus((prevStatus) =>
                            prevStatus === "SUBMITTED" ||
                            prevStatus === "SUBMITTING"
                                ? prevStatus
                                : "DRAFT"
                        );
                    }
                }

                void refreshConversations();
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
        [refreshConversations, userId]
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

    const saveDraftEdits = useCallback(
        async (
            draft: Partial<ServiceRequestDraftDTO>,
            formState?: TroubleshootingDraftFormState | null
        ) => {
            const activeSessionId = sessionIdRef.current;
            if (
                !activeSessionId ||
                submissionStatus === "SUBMITTED" ||
                submissionStatus === "SUBMITTING"
            ) {
                return false;
            }

            try {
                setIsSavingDraft(true);
                const response = await troubleshootingApi.updateDraft(
                    activeSessionId,
                    {
                        draft,
                        formState,
                    }
                );
                if (response.data?.success && response.data.data) {
                    const updated = response.data.data;
                    setServiceRequestDraft(updated.serviceRequestDraft);
                    setDraftFormState(updated.draftFormState);
                    return true;
                }
                return false;
            } catch {
                // Silent auto-save fallback; explicit submit surfaces validation errors
                return false;
            } finally {
                setIsSavingDraft(false);
            }
        },
        [submissionStatus]
    );

    const submitDraftServiceRequest = useCallback(
        async (payload: SubmitTroubleshootingServiceRequestPayload) => {
            const activeSessionId = sessionIdRef.current;
            if (!activeSessionId || isSubmittingDraftRef.current) {
                return null;
            }
            if (
                submissionStatus === "SUBMITTED" ||
                submissionStatus === "SUBMITTING"
            ) {
                return null;
            }

            isSubmittingDraftRef.current = true;
            setIsSubmittingDraft(true);
            setDraftError(null);

            const currentEpoch = conversationEpochRef.current;

            try {
                const response = await troubleshootingApi.submitServiceRequest(
                    activeSessionId,
                    payload
                );

                if (conversationEpochRef.current !== currentEpoch) {
                    return null;
                }

                if (!response.data?.success || !response.data.data) {
                    throw new Error("Failed to submit service request");
                }

                const result = response.data.data;
                setSubmissionStatus("SUBMITTED");
                setServiceRequestId(result.serviceRequest.id);
                setSubmittedAt(
                    result.conversation.submittedAt ?? new Date().toISOString()
                );
                setServiceRequestDraft(
                    result.conversation.serviceRequestDraft ?? null
                );
                setDraftFormState(result.conversation.draftFormState ?? null);
                void refreshConversations();

                return result;
            } catch (err: unknown) {
                if (conversationEpochRef.current === currentEpoch) {
                    const parsed = parseTroubleshootingError(err);
                    setDraftError(parsed.message);
                }
                throw err;
            } finally {
                if (conversationEpochRef.current === currentEpoch) {
                    isSubmittingDraftRef.current = false;
                    setIsSubmittingDraft(false);
                }
            }
        },
        [refreshConversations, submissionStatus]
    );

    const startNewSession = useCallback(() => {
        conversationEpochRef.current += 1;
        isSendingRef.current = false;
        isSubmittingDraftRef.current = false;
        sessionIdRef.current = null;
        setSessionId(null);
        setMessages([]);
        setError(null);
        setDraftError(null);
        setIsLoading(false);
        setIsLoadingConversation(false);
        setIsEscalated(false);
        setServiceRequestDraft(null);
        setDraftFormState(null);
        setSubmissionStatus("NONE");
        setServiceRequestId(null);
        setSubmittedAt(null);
        writeStoredSessionId(userId, null);
    }, [userId]);

    const latestNextAction =
        [...messages]
            .reverse()
            .find((msg) => msg.role === "assistant" && msg.nextAction)
            ?.nextAction ?? null;

    return {
        messages,
        sessionId,
        conversations: isAuthenticated && userId ? conversations : [],
        isLoading,
        isLoadingConversation,
        isLoadingHistory,
        error,
        latestNextAction,
        isEscalated,
        serviceRequestDraft,
        draftFormState,
        submissionStatus,
        serviceRequestId,
        submittedAt,
        isSavingDraft,
        isSubmittingDraft,
        draftError,
        sendMessage,
        retryLastMessage,
        startNewSession,
        selectConversation,
        refreshConversations,
        saveDraftEdits,
        submitDraftServiceRequest,
    };
}
