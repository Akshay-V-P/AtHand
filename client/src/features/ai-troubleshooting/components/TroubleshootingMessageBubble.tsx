import { Link } from "react-router-dom";
import {
    AlertCircle,
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    RotateCcw,
    Sparkles,
    Wrench,
} from "lucide-react";
import type {
    TroubleshootingMessage,
    TroubleshootingNextAction,
} from "../types/troubleshooting.types";

interface TroubleshootingMessageBubbleProps {
    message: TroubleshootingMessage;
    isLoading?: boolean;
    hideEscalateActions?: boolean;
    onStartNewSession?: () => void;
    onNavigate?: () => void;
}

function formatMessageTime(isoDate: string): string {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getActionBadge(nextAction?: TroubleshootingNextAction) {
    switch (nextAction) {
        case "SUGGEST_CHECK":
            return {
                label: "Suggested Check",
                icon: Wrench,
                badgeClass: "bg-sky-100 text-sky-800 border-sky-200/80",
                cardClass: "bg-sky-50/75 border-sky-200/90",
            };
        case "RESOLVED":
            return {
                label: "Issue Resolved",
                icon: CheckCircle2,
                badgeClass:
                    "bg-emerald-100 text-emerald-800 border-emerald-200/80",
                cardClass: "bg-emerald-50/80 border-emerald-200",
            };
        case "ESCALATE":
            return {
                label: "Professional Assistance Recommended",
                icon: AlertTriangle,
                badgeClass: "bg-amber-100 text-amber-900 border-amber-200/80",
                cardClass: "bg-amber-50/85 border-amber-200",
            };
        case "ASK_QUESTION":
        default:
            return null;
    }
}

export function TroubleshootingMessageBubble({
    message,
    isLoading = false,
    hideEscalateActions = false,
    onStartNewSession,
    onNavigate,
}: TroubleshootingMessageBubbleProps) {
    if (message.role === "customer") {
        const isFailed = message.status === "failed";
        return (
            <div className="flex flex-col items-end w-full">
                <div
                    className={`max-w-[84%] sm:max-w-[72%] rounded-3xl rounded-br-md px-5 py-3 bg-[#1E293B] text-white shadow-xs ${
                        isFailed ? "ring-2 ring-red-400" : ""
                    }`}
                >
                    <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words text-left">
                        {message.content}
                    </p>
                </div>
                <div className="flex items-center justify-end gap-2 mt-1.5 px-1 text-[11px] text-gray-400">
                    <span>{formatMessageTime(message.createdAt)}</span>
                    {isFailed && (
                        <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                            <AlertCircle className="w-3 h-3" />
                            Not delivered
                        </span>
                    )}
                </div>
            </div>
        );
    }

    const actionMeta = getActionBadge(message.nextAction);
    const ActionIcon = actionMeta?.icon;
    const isActionCard = actionMeta !== null;

    return (
        <div
            data-next-action={message.nextAction ?? "ASK_QUESTION"}
            className="flex items-start gap-3 sm:gap-4 w-full"
        >
            <div
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
            >
                <Sparkles className="w-4 h-4" />
            </div>

            <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-gray-900">
                        At.Hand AI
                    </span>
                    {actionMeta && ActionIcon && (
                        <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${actionMeta.badgeClass}`}
                        >
                            <ActionIcon className="w-3 h-3" />
                            {actionMeta.label}
                        </span>
                    )}
                    <span className="text-[11px] text-gray-400">
                        {formatMessageTime(message.createdAt)}
                    </span>
                </div>

                {isActionCard && actionMeta ? (
                    <div
                        className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${actionMeta.cardClass}`}
                    >
                        <p className="text-sm sm:text-[15px] leading-7 whitespace-pre-wrap break-words text-gray-800">
                            {message.content}
                        </p>

                        {message.nextAction === "SUGGEST_CHECK" && (
                            <p className="text-xs font-medium text-sky-800/90 pt-2 border-t border-sky-200/70">
                                Perform this check safely and reply below with
                                what you observe.
                            </p>
                        )}

                        {message.nextAction === "RESOLVED" && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-emerald-200/80">
                                <span className="text-xs font-medium text-emerald-800">
                                    Glad your appliance is back on track. You
                                    can ask a follow-up anytime.
                                </span>
                                {onStartNewSession && (
                                    <button
                                        type="button"
                                        onClick={onStartNewSession}
                                        disabled={isLoading}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        Start new chat
                                    </button>
                                )}
                            </div>
                        )}

                        {message.nextAction === "ESCALATE" &&
                            !hideEscalateActions && (
                                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-amber-200/80">
                                    <Link
                                        to="/service-requests"
                                        onClick={() => onNavigate?.()}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold transition-colors"
                                    >
                                        Request a Service
                                        <ArrowRight className="w-3.5 h-3.5" />
                                    </Link>
                                    <Link
                                        to="/services"
                                        onClick={() => onNavigate?.()}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-950 text-xs font-semibold transition-colors"
                                    >
                                        Browse Local Experts
                                    </Link>
                                </div>
                            )}
                    </div>
                ) : (
                    <div className="text-sm sm:text-[15px] leading-7 whitespace-pre-wrap break-words text-gray-800">
                        {message.content}
                    </div>
                )}
            </div>
        </div>
    );
}
