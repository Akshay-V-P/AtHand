import { AlertCircle, Check, CheckCheck, Clock } from "lucide-react";
import PresignedImage from "@/shared/components/PresignedImage";
import type { ChatMessage, ChatParticipantRole } from "../types/chat.types";

interface ChatMessageBubbleProps {
    message: ChatMessage;
    isOwn: boolean;
    senderDisplayName?: string;
    isSeenByOther?: boolean;
    showSenderHeader?: boolean;
    onPreviewImage?: (keyOrUrl: string) => void;
}

const ROLE_BADGE_MAP: Record<
    ChatParticipantRole,
    { label: string; badgeClass: string }
> = {
    CUSTOMER: {
        label: "Customer",
        badgeClass: "bg-sky-100 text-sky-800",
    },
    PROVIDER: {
        label: "Technician",
        badgeClass: "bg-indigo-100 text-indigo-800",
    },
    ADMIN: {
        label: "Admin Support",
        badgeClass: "bg-amber-100 text-amber-800",
    },
};

function formatMessageTime(isoDate: string): string {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function ChatMessageBubble({
    message,
    isOwn,
    senderDisplayName,
    isSeenByOther = false,
    showSenderHeader = true,
    onPreviewImage,
}: ChatMessageBubbleProps) {
    if (message.messageType === "SYSTEM") {
        return (
            <div className="flex justify-center my-2 px-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-gray-100 border border-gray-200/80 text-[11px] font-medium text-gray-600 text-center">
                    {message.content}
                </span>
            </div>
        );
    }

    const roleMeta = ROLE_BADGE_MAP[message.senderRole] ?? ROLE_BADGE_MAP.CUSTOMER;
    const attachments = message.attachments ?? [];

    return (
        <div
            className={`flex flex-col ${
                isOwn ? "items-end" : "items-start"
            } max-w-full`}
        >
            {showSenderHeader && !isOwn && (
                <div className="flex items-center gap-1.5 mb-1 px-1">
                    <span className="text-[11px] font-semibold text-gray-700">
                        {senderDisplayName || message.senderName || roleMeta.label}
                    </span>
                    <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${roleMeta.badgeClass}`}
                    >
                        {roleMeta.label}
                    </span>
                </div>
            )}

            <div
                className={`max-w-[82%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 shadow-2xs space-y-2 ${
                    isOwn
                        ? "bg-gray-900 text-white rounded-br-sm"
                        : "bg-white text-gray-900 border border-gray-200/80 rounded-bl-sm"
                } ${message.optimisticStatus === "failed" ? "ring-2 ring-red-400" : ""}`}
            >
                {attachments.length > 0 && (
                    <div
                        className={`grid gap-1.5 ${
                            attachments.length > 1 ? "grid-cols-2" : "grid-cols-1"
                        }`}
                    >
                        {attachments.map((att, index) => {
                            const src = att.previewUrl || att.key;
                            return (
                                <button
                                    key={`${att.key || att.previewUrl || index}`}
                                    type="button"
                                    onClick={() => src && onPreviewImage?.(src)}
                                    className="block rounded-xl overflow-hidden bg-black/5 border border-black/10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                                >
                                    {att.previewUrl ? (
                                        <img
                                            src={att.previewUrl}
                                            alt={att.fileName || "Attachment"}
                                            className="max-h-52 w-full object-cover"
                                        />
                                    ) : (
                                        <PresignedImage
                                            src={att.key}
                                            alt={att.fileName || "Chat attachment"}
                                            className="max-h-52 w-full object-cover"
                                            containerClassName="min-w-[140px] min-h-[100px]"
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                )}

                {message.content && (
                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {message.content}
                    </p>
                )}

                <div
                    className={`flex items-center justify-end gap-1 text-[10px] ${
                        isOwn ? "text-gray-300" : "text-gray-400"
                    }`}
                >
                    <span>{formatMessageTime(message.createdAt)}</span>
                    {isOwn && (
                        <span className="inline-flex items-center">
                            {message.optimisticStatus === "sending" ? (
                                <Clock size={11} className="opacity-75" />
                            ) : message.optimisticStatus === "failed" ? (
                                <AlertCircle size={11} className="text-red-400" />
                            ) : isSeenByOther ? (
                                <CheckCheck size={12} className="text-sky-400" />
                            ) : (
                                <Check size={12} className="opacity-80" />
                            )}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}
