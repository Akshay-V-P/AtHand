import { useCallback, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import {
    AlertCircle,
    ArrowLeft,
    ArrowUp,
    Flame,
    History,
    Loader2,
    MessageSquare,
    PanelLeft,
    RotateCcw,
    Snowflake,
    Sparkles,
    SquarePen,
    Waves,
    Wind,
    X,
} from "lucide-react";
import { Button } from "@/shared/components/Button";
import { useAppSelector } from "@/hooks/storeHook";
import { useTroubleshootingChat } from "../hooks/useTroubleshootingChat";
import type { TroubleshootingConversationSummary } from "../types/troubleshooting.types";
import { InlineServiceRequestDraftCard } from "./InlineServiceRequestDraftCard";
import { TroubleshootingMessageBubble } from "./TroubleshootingMessageBubble";

const STARTER_CARDS = [
    {
        prompt: "My refrigerator isn't cooling",
        subtitle: "Temperature, airflow & seal checks",
        icon: Snowflake,
    },
    {
        prompt: "Washing machine won't spin",
        subtitle: "Load balance, lid & drain checks",
        icon: Waves,
    },
    {
        prompt: "AC is blowing warm air",
        subtitle: "Thermostat, filter & breaker checks",
        icon: Wind,
    },
    {
        prompt: "Water heater has no hot water",
        subtitle: "Pilot, breaker & thermostat checks",
        icon: Flame,
    },
];

let cachedDisplayTransitionSupport: boolean | undefined;

function canTransitionDisplay(): boolean {
    if (cachedDisplayTransitionSupport !== undefined) {
        return cachedDisplayTransitionSupport;
    }
    if (
        typeof window === "undefined" ||
        !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
        !document.body
    ) {
        return false;
    }
    const probe = document.createElement("div");
    probe.style.cssText =
        "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    const initialDisplay = getComputedStyle(probe).display;
    probe.style.display = "none";
    cachedDisplayTransitionSupport =
        initialDisplay === "block" &&
        getComputedStyle(probe).display === "block";
    probe.remove();
    return cachedDisplayTransitionSupport;
}

function supportsTopLayerExit(): boolean {
    return (
        typeof window !== "undefined" &&
        Boolean(window.CSS?.supports?.("overlay", "auto")) &&
        canTransitionDisplay()
    );
}

function prefersReducedMotion(): boolean {
    return (
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    );
}

function getConversationBadge(item: TroubleshootingConversationSummary): {
    label: string;
    className: string;
} {
    if (item.submissionStatus === "SUBMITTED") {
        return {
            label: "Submitted",
            className: "bg-emerald-100 text-emerald-800",
        };
    }
    if (item.isEscalated || item.submissionStatus === "DRAFT") {
        return {
            label: "Draft ready",
            className: "bg-amber-100 text-amber-900",
        };
    }
    if (item.isResolved) {
        return {
            label: "Resolved",
            className: "bg-teal-100 text-teal-800",
        };
    }
    return {
        label: "Active",
        className: "bg-slate-200/80 text-slate-700",
    };
}

export function TroubleshootingChat() {
    const dialogHeadingId = useId();
    const composerInputId = useId();
    const { isAuthenticated, isLoading: isAuthLoading } = useAppSelector(
        (state) => state.auth
    );
    const {
        messages,
        sessionId,
        conversations,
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
        saveDraftEdits,
        submitDraftServiceRequest,
    } = useTroubleshootingChat();

    const [draft, setDraft] = useState("");
    const [isExpanded, setIsExpanded] = useState(false);
    const [useFallbackAnim, setUseFallbackAnim] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(true);
    const [isMobileHistoryOpen, setIsMobileHistoryOpen] = useState(false);

    const dialogRef = useRef<HTMLDialogElement | null>(null);
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const collapsedInputRef = useRef<HTMLInputElement | null>(null);
    const composerRef = useRef<HTMLTextAreaElement | null>(null);
    const isClosingRef = useRef(false);

    const focusComposer = useCallback(() => {
        const el = composerRef.current;
        if (!el) return;
        if (document.activeElement !== el) {
            el.focus({ preventScroll: true });
            const len = el.value.length;
            el.setSelectionRange(len, len);
        }
    }, []);

    const syncTextareaHeight = useCallback(() => {
        const el = composerRef.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    }, []);

    useEffect(() => {
        if (isExpanded) {
            syncTextareaHeight();
        }
    }, [draft, isExpanded, syncTextareaHeight]);

    useEffect(() => {
        if (!isExpanded) return;
        const container = scrollContainerRef.current;
        if (!container) return;
        container.scrollTo({
            top: container.scrollHeight,
            behavior: "smooth",
        });
    }, [
        isExpanded,
        messages.length,
        isLoading,
        error,
        isEscalated,
        submissionStatus,
    ]);

    const openAssistant = useCallback(
        (initialTextToSend?: string) => {
            if (isExpanded) {
                focusComposer();
                if (initialTextToSend?.trim()) {
                    void sendMessage(initialTextToSend);
                }
                return;
            }

            const canViewTransition =
                typeof document !== "undefined" &&
                typeof document.startViewTransition === "function" &&
                !prefersReducedMotion();

            if (canViewTransition) {
                setUseFallbackAnim(false);
                const transition = document.startViewTransition(() => {
                    flushSync(() => {
                        setIsExpanded(true);
                    });
                    if (dialogRef.current && !dialogRef.current.open) {
                        dialogRef.current.showModal();
                    }
                });

                requestAnimationFrame(() => {
                    focusComposer();
                });

                void transition.finished.finally(() => {
                    if (dialogRef.current?.open) {
                        focusComposer();
                    }
                });
            } else {
                setUseFallbackAnim(true);
                flushSync(() => {
                    setIsExpanded(true);
                });
                if (dialogRef.current && !dialogRef.current.open) {
                    dialogRef.current.showModal();
                }
                requestAnimationFrame(() => {
                    focusComposer();
                });
            }

            if (initialTextToSend?.trim()) {
                setDraft("");
                void sendMessage(initialTextToSend).finally(() => {
                    requestAnimationFrame(() => {
                        focusComposer();
                    });
                });
            }
        },
        [focusComposer, isExpanded, sendMessage]
    );

    const closeAssistant = useCallback(async (restoreFocus = true) => {
        const dialog = dialogRef.current;
        if (!dialog || !dialog.open || isClosingRef.current) return;
        isClosingRef.current = true;
        setIsMobileHistoryOpen(false);

        const canViewTransition =
            typeof document !== "undefined" &&
            typeof document.startViewTransition === "function" &&
            !prefersReducedMotion();

        try {
            if (canViewTransition) {
                setUseFallbackAnim(false);
                const transition = document.startViewTransition(() => {
                    if (dialog.open) {
                        dialog.close();
                    }
                    flushSync(() => {
                        setIsExpanded(false);
                    });
                });

                await transition.finished.catch(() => undefined);
            } else {
                setUseFallbackAnim(true);
                if (!supportsTopLayerExit()) {
                    dialog.setAttribute("data-closing", "");
                    const animations = dialog.getAnimations({
                        subtree: true,
                    });
                    if (animations.length > 0) {
                        await Promise.race([
                            Promise.allSettled(
                                animations.map((a) => a.finished)
                            ),
                            new Promise((resolve) => setTimeout(resolve, 600)),
                        ]);
                    }
                    dialog.removeAttribute("data-closing");
                }
                if (dialog.open) {
                    dialog.close();
                }
                setIsExpanded(false);
            }
        } finally {
            isClosingRef.current = false;
            if (restoreFocus) {
                requestAnimationFrame(() => {
                    collapsedInputRef.current?.focus({
                        preventScroll: true,
                    });
                });
            }
        }
    }, []);

    const handleHeroSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = draft.trim();
        openAssistant(trimmed || undefined);
    };

    const handleSendMessage = async (textToSend?: string) => {
        const value = (textToSend ?? draft).trim();
        if (!value || isLoading) return;

        if (!textToSend) {
            setDraft("");
        }

        requestAnimationFrame(() => {
            syncTextareaHeight();
            focusComposer();
        });

        await sendMessage(value);

        requestAnimationFrame(() => {
            focusComposer();
        });
    };

    const handleComposerSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        void handleSendMessage();
    };

    const handleComposerKeyDown = (
        e: React.KeyboardEvent<HTMLTextAreaElement>
    ) => {
        if (
            e.key === "Enter" &&
            !e.shiftKey &&
            !e.nativeEvent.isComposing
        ) {
            e.preventDefault();
            void handleSendMessage();
        }
    };

    const handleStartNewChat = () => {
        if (isLoading) return;
        startNewSession();
        setDraft("");
        setIsMobileHistoryOpen(false);
        requestAnimationFrame(() => {
            syncTextareaHeight();
            focusComposer();
        });
    };

    const handleSelectConversation = async (targetSessionId: string) => {
        if (isLoading || targetSessionId === sessionId) {
            setIsMobileHistoryOpen(false);
            return;
        }
        setIsMobileHistoryOpen(false);
        await selectConversation(targetSessionId);
        requestAnimationFrame(() => {
            focusComposer();
        });
    };

    const handleRetry = async () => {
        await retryLastMessage();
        requestAnimationFrame(() => {
            focusComposer();
        });
    };

    const hasInlineDraftCard =
        Boolean(sessionId) &&
        ((isEscalated && Boolean(serviceRequestDraft)) ||
            (submissionStatus === "SUBMITTED" && Boolean(serviceRequestId)));

    const composerPlaceholder =
        submissionStatus === "SUBMITTED"
            ? "Ask a follow-up question or start a new chat..."
            : hasInlineDraftCard
              ? "Ask a follow-up question or review your draft above..."
              : latestNextAction === "SUGGEST_CHECK"
                ? "Share what happened after performing the check..."
                : latestNextAction === "RESOLVED"
                  ? "Ask a follow-up question or start a new chat..."
                  : messages.length > 0
                    ? "Reply to At.Hand AI..."
                    : "Describe your appliance issue (e.g., My refrigerator isn't cooling)...";

    const useViewTransitionShell =
        typeof document !== "undefined" &&
        typeof document.startViewTransition === "function" &&
        !prefersReducedMotion();

    const renderHistoryList = () => (
        <div className="flex flex-col h-full">
            <div className="p-3 border-b border-gray-200/70 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider px-1">
                    Conversations
                </span>
                <button
                    type="button"
                    onClick={handleStartNewChat}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 border border-gray-200 text-xs font-semibold text-gray-800 transition-colors cursor-pointer disabled:opacity-40"
                >
                    <SquarePen className="w-3.5 h-3.5" />
                    New
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {!isAuthenticated ? (
                    <p className="text-xs text-gray-500 p-3">
                        Sign in to view and continue your saved troubleshooting
                        conversations.
                    </p>
                ) : isLoadingHistory && conversations.length === 0 ? (
                    <div className="flex items-center gap-2 text-xs text-gray-500 p-3">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Loading conversations...
                    </div>
                ) : conversations.length === 0 ? (
                    <div className="text-center p-4 text-xs text-gray-500 space-y-1">
                        <History className="w-5 h-5 mx-auto text-gray-400" />
                        <p className="font-medium text-gray-700">
                            No saved chats yet
                        </p>
                        <p>Your troubleshooting history will appear here.</p>
                    </div>
                ) : (
                    conversations.map((item) => {
                        const isActive = item.sessionId === sessionId;
                        const badge = getConversationBadge(item);
                        return (
                            <button
                                key={item.sessionId}
                                type="button"
                                onClick={() =>
                                    void handleSelectConversation(
                                        item.sessionId
                                    )
                                }
                                className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer space-y-1 ${
                                    isActive
                                        ? "bg-white border-gray-300 shadow-2xs"
                                        : "bg-transparent border-transparent hover:bg-white/80 hover:border-gray-200/70"
                                }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <span className="text-xs font-semibold text-gray-900 line-clamp-1">
                                        {item.title}
                                    </span>
                                    <span
                                        className={`shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${badge.className}`}
                                    >
                                        {badge.label}
                                    </span>
                                </div>
                                {item.lastMessagePreview && (
                                    <p className="text-[11px] text-gray-500 line-clamp-1">
                                        {item.lastMessagePreview}
                                    </p>
                                )}
                            </button>
                        );
                    })
                )}
            </div>
        </div>
    );

    return (
        <>
            {/* Home Page Hero Trigger */}
            <div className="w-full max-w-2xl flex flex-col items-center gap-3">
                <form
                    onSubmit={handleHeroSubmit}
                    style={
                        !isExpanded && useViewTransitionShell
                            ? { viewTransitionName: "ai-assistant-surface" }
                            : undefined
                    }
                    className={`flex items-center bg-white/95 backdrop-blur-lg p-1.5 rounded-2xl w-full h-14 shadow-xl border border-white/60 focus-within:ring-2 focus-within:ring-gray-900/15 transition-shadow cursor-text ${
                        isExpanded ? "invisible pointer-events-none" : ""
                    }`}
                    onClick={() => openAssistant()}
                >
                    <span className="pl-3 sm:pl-4 text-blue-600 flex items-center shrink-0">
                        <Sparkles className="w-4 h-4" />
                    </span>
                    <input
                        ref={collapsedInputRef}
                        type="text"
                        value={draft}
                        onClick={(e) => {
                            e.stopPropagation();
                            openAssistant();
                        }}
                        onChange={(e) => {
                            setDraft(e.target.value);
                            if (!isExpanded) {
                                openAssistant();
                            }
                        }}
                        placeholder="What do you need help with?"
                        aria-label="Open At.Hand AI troubleshooting assistant"
                        className="flex-1 min-w-0 bg-transparent px-2.5 sm:px-4 py-3 text-xs md:text-sm focus:outline-none text-gray-800 placeholder-gray-400 cursor-text"
                    />
                    <Button
                        type="submit"
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-xl !px-3.5 sm:!px-5 md:h-auto shrink-0"
                    >
                        Ask AI
                    </Button>
                </form>

                {!isExpanded && messages.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                            type="button"
                            onClick={() => openAssistant()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/85 hover:bg-white text-xs font-semibold text-gray-800 border border-white shadow-xs transition-colors cursor-pointer"
                        >
                            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                            Resume AI session ({messages.length}{" "}
                            {messages.length === 1 ? "message" : "messages"})
                        </button>
                        <button
                            type="button"
                            onClick={handleStartNewChat}
                            disabled={isLoading}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/60 hover:bg-white/90 text-xs font-medium text-gray-600 hover:text-gray-900 transition-colors cursor-pointer disabled:opacity-50"
                        >
                            <RotateCcw className="w-3 h-3" />
                            New chat
                        </button>
                    </div>
                ) : !isExpanded && conversations.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                            type="button"
                            onClick={() => openAssistant()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/80 hover:bg-white text-xs font-semibold text-gray-800 border border-white shadow-xs transition-colors cursor-pointer"
                        >
                            <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                            Past troubleshooting chats ({conversations.length})
                        </button>
                    </div>
                ) : !isExpanded ? (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        {STARTER_CARDS.slice(0, 3).map((item) => (
                            <button
                                key={item.prompt}
                                type="button"
                                onClick={() => openAssistant(item.prompt)}
                                className="px-3 py-1 rounded-full bg-white/70 hover:bg-white border border-white/80 text-[11px] sm:text-xs font-medium text-gray-700 hover:text-gray-900 transition-colors cursor-pointer"
                            >
                                {item.prompt}
                            </button>
                        ))}
                    </div>
                ) : null}
            </div>

            {/* Full-Screen AI Assistant Workspace */}
            <dialog
                ref={dialogRef}
                aria-labelledby={dialogHeadingId}
                data-fallback-anim={useFallbackAnim ? "true" : undefined}
                onCancel={(e) => {
                    e.preventDefault();
                    void closeAssistant(true);
                }}
                style={
                    isExpanded && useViewTransitionShell
                        ? { viewTransitionName: "ai-assistant-surface" }
                        : undefined
                }
                className="ai-assistant-dialog"
            >
                <div className="h-full w-full bg-white flex text-left relative overflow-hidden">
                    {/* Desktop Conversation Sidebar */}
                    {isHistoryOpen && (
                        <aside className="hidden lg:flex w-72 shrink-0 border-r border-gray-100 bg-[#F8FAFC] flex-col">
                            {renderHistoryList()}
                        </aside>
                    )}

                    {/* Mobile / Tablet History Drawer */}
                    {isMobileHistoryOpen && (
                        <div className="lg:hidden fixed inset-0 z-30 flex">
                            <div
                                className="fixed inset-0 bg-gray-900/35 backdrop-blur-[1px]"
                                onClick={() => setIsMobileHistoryOpen(false)}
                            />
                            <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[#F8FAFC] border-r border-gray-200 shadow-xl flex flex-col">
                                <div className="px-3 pt-3 flex items-center justify-between">
                                    <span className="text-xs font-bold text-gray-900 px-1">
                                        History
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setIsMobileHistoryOpen(false)
                                        }
                                        aria-label="Close history"
                                        className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-200/70 cursor-pointer"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                                {renderHistoryList()}
                            </aside>
                        </div>
                    )}

                    {/* Main Assistant Column */}
                    <div className="flex-1 min-w-0 flex flex-col h-full bg-white">
                        {/* Top Assistant Bar */}
                        <header className="h-16 px-4 sm:px-6 border-b border-gray-100 bg-white/95 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
                            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setIsHistoryOpen((prev) => !prev)
                                    }
                                    aria-label="Toggle desktop history sidebar"
                                    className="hidden lg:inline-flex p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                                >
                                    <PanelLeft className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsMobileHistoryOpen(true)}
                                    aria-label="Open conversation history"
                                    className="lg:hidden inline-flex p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                                >
                                    <PanelLeft className="w-4 h-4" />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => void closeAssistant(true)}
                                    aria-label="Back to home page"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    <span className="hidden sm:inline">
                                        Home
                                    </span>
                                </button>

                                <div className="h-5 w-px bg-gray-200 hidden sm:block" />

                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                        <Sparkles className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <h1
                                                id={dialogHeadingId}
                                                tabIndex={-1}
                                                className="text-sm sm:text-base font-bold text-gray-900 tracking-tight truncate focus:outline-none"
                                            >
                                                At
                                                <span className="text-red-500">
                                                    .
                                                </span>
                                                Hand AI
                                            </h1>
                                            <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium">
                                                Troubleshooting Assistant
                                            </span>
                                            {sessionId && (
                                                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                    Saved
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={handleStartNewChat}
                                    disabled={
                                        isLoading ||
                                        (messages.length === 0 && !error)
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <SquarePen className="w-4 h-4" />
                                    <span className="hidden sm:inline">
                                        New chat
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => void closeAssistant(true)}
                                    aria-label="Close AI assistant"
                                    className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </header>

                        {/* Optional Auth Notice */}
                        {!isAuthLoading && !isAuthenticated && (
                            <div className="bg-sky-50/80 border-b border-sky-100 px-4 sm:px-6 py-2.5 shrink-0">
                                <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-sky-900">
                                    <span>
                                        Sign in to your At.Hand account to run
                                        AI troubleshooting diagnostics.
                                    </span>
                                    <Link
                                        to="/login"
                                        onClick={() =>
                                            void closeAssistant(false)
                                        }
                                        className="font-semibold text-sky-800 underline hover:text-sky-950"
                                    >
                                        Log in
                                    </Link>
                                </div>
                            </div>
                        )}

                        {/* Main Conversation Stream */}
                        <div
                            ref={scrollContainerRef}
                            className="flex-1 overflow-y-auto bg-gradient-to-b from-slate-50/40 via-white to-white"
                        >
                            <div className="max-w-3xl mx-auto w-full min-h-full px-4 sm:px-6 py-6 sm:py-10 flex flex-col">
                                {isLoadingConversation ? (
                                    <div className="flex-1 flex flex-col items-center justify-center gap-3 text-gray-500">
                                        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                                        <p className="text-sm font-medium">
                                            Restoring conversation...
                                        </p>
                                    </div>
                                ) : messages.length === 0 ? (
                                    <div className="flex-1 flex flex-col items-center justify-center py-6 sm:py-10 text-center">
                                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 text-white flex items-center justify-center mb-5 shadow-md">
                                            <Sparkles className="w-7 h-7" />
                                        </div>
                                        <h2 className="text-2xl sm:text-4xl font-bold text-gray-900 tracking-tight max-w-xl">
                                            What can I help troubleshoot today?
                                        </h2>
                                        <p className="text-sm sm:text-base text-gray-500 mt-3 max-w-lg">
                                            Describe your appliance symptom for
                                            guided diagnostic questions and
                                            safe checks before hiring an expert.
                                        </p>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl mt-8 text-left">
                                            {STARTER_CARDS.map((card) => {
                                                const CardIcon = card.icon;
                                                return (
                                                    <button
                                                        key={card.prompt}
                                                        type="button"
                                                        disabled={isLoading}
                                                        onClick={() =>
                                                            void handleSendMessage(
                                                                card.prompt
                                                            )
                                                        }
                                                        className="group flex items-start gap-3.5 p-4 rounded-2xl bg-white hover:bg-slate-50/90 border border-gray-200/80 hover:border-gray-300 shadow-2xs hover:shadow-sm transition-all cursor-pointer disabled:opacity-50"
                                                    >
                                                        <div className="w-9 h-9 rounded-xl bg-slate-100 group-hover:bg-blue-50 text-slate-600 group-hover:text-blue-600 flex items-center justify-center shrink-0 transition-colors">
                                                            <CardIcon className="w-4 h-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-semibold text-gray-900">
                                                                {card.prompt}
                                                            </p>
                                                            <p className="text-xs text-gray-500 mt-0.5">
                                                                {card.subtitle}
                                                            </p>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-6 pb-4">
                                        {messages.map((msg) => (
                                            <TroubleshootingMessageBubble
                                                key={msg.id}
                                                message={msg}
                                                isLoading={isLoading}
                                                hideEscalateActions={
                                                    hasInlineDraftCard
                                                }
                                                onStartNewSession={
                                                    handleStartNewChat
                                                }
                                                onNavigate={() =>
                                                    void closeAssistant(false)
                                                }
                                            />
                                        ))}

                                        {hasInlineDraftCard && sessionId && (
                                            <InlineServiceRequestDraftCard
                                                sessionId={sessionId}
                                                draft={serviceRequestDraft}
                                                savedFormState={draftFormState}
                                                submissionStatus={
                                                    submissionStatus
                                                }
                                                serviceRequestId={
                                                    serviceRequestId
                                                }
                                                submittedAt={submittedAt}
                                                isSavingDraft={isSavingDraft}
                                                isSubmitting={isSubmittingDraft}
                                                submitError={draftError}
                                                onSaveDraft={saveDraftEdits}
                                                onSubmit={
                                                    submitDraftServiceRequest
                                                }
                                                onNavigate={() =>
                                                    void closeAssistant(false)
                                                }
                                            />
                                        )}

                                        {isLoading && (
                                            <div
                                                aria-live="polite"
                                                className="flex items-start gap-3 sm:gap-4 w-full"
                                            >
                                                <div
                                                    aria-hidden="true"
                                                    className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
                                                >
                                                    <Sparkles className="w-4 h-4 animate-pulse" />
                                                </div>
                                                <div className="flex items-center gap-2.5 pt-1.5 text-sm text-gray-500">
                                                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                                                    <span>
                                                        Analyzing your issue...
                                                    </span>
                                                </div>
                                            </div>
                                        )}

                                        {error && (
                                            <div
                                                role="alert"
                                                className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                            >
                                                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-red-900">
                                                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                                                    <span>{error.message}</span>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                                    {error.isAuthError && (
                                                        <Link
                                                            to="/login"
                                                            onClick={() =>
                                                                void closeAssistant(
                                                                    false
                                                                )
                                                            }
                                                            className="px-3.5 py-1.5 rounded-xl bg-white border border-red-200 text-xs font-semibold text-red-900 hover:bg-red-100/60 transition-colors"
                                                        >
                                                            Log in
                                                        </Link>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onMouseDown={(e) =>
                                                            e.preventDefault()
                                                        }
                                                        onClick={() =>
                                                            void handleRetry()
                                                        }
                                                        disabled={isLoading}
                                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                                    >
                                                        <RotateCcw className="w-3.5 h-3.5" />
                                                        Retry
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Sticky Gemini/ChatGPT-style Bottom Composer */}
                        <div className="bg-gradient-to-t from-white via-white to-white/80 pt-2 pb-4 sm:pb-6 px-4 sm:px-6 shrink-0">
                            <div className="max-w-3xl mx-auto w-full">
                                <form
                                    onSubmit={handleComposerSubmit}
                                    className="flex items-end gap-2 bg-[#F8FAFC] border border-gray-200/90 rounded-[26px] px-4 py-2.5 shadow-md focus-within:bg-white focus-within:border-gray-300 focus-within:shadow-lg transition-all"
                                >
                                    <label
                                        htmlFor={composerInputId}
                                        className="sr-only"
                                    >
                                        Message At.Hand AI
                                    </label>
                                    <textarea
                                        id={composerInputId}
                                        ref={composerRef}
                                        rows={1}
                                        value={draft}
                                        onChange={(e) =>
                                            setDraft(e.target.value)
                                        }
                                        onKeyDown={handleComposerKeyDown}
                                        placeholder={composerPlaceholder}
                                        maxLength={4000}
                                        className="flex-1 min-w-0 resize-none bg-transparent py-1.5 text-sm sm:text-[15px] leading-6 text-gray-900 placeholder:text-gray-400 focus:outline-none max-h-40"
                                    />
                                    <button
                                        type="submit"
                                        onMouseDown={(e) => e.preventDefault()}
                                        disabled={isLoading || !draft.trim()}
                                        aria-label="Send message"
                                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gray-900 hover:bg-black text-white flex items-center justify-center transition-colors cursor-pointer disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed shrink-0"
                                    >
                                        {isLoading ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <ArrowUp className="w-4 h-4" />
                                        )}
                                    </button>
                                </form>
                                <p className="text-[11px] text-gray-400 text-center mt-2">
                                    At.Hand AI provides safe diagnostic
                                    guidance. Press Enter to send · Shift +
                                    Enter for a new line.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </dialog>
        </>
    );
}
