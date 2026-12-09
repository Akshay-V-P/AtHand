import { useEffect, useMemo, useRef } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import type { ChatMessage, ChatParticipant } from "../types/chat.types";
import { ChatMessageBubble } from "./ChatMessageBubble";

interface ChatMessageListProps {
    messages: ChatMessage[];
    participants: ChatParticipant[];
    currentUserId: string;
    hasMore: boolean;
    isLoadingMessages: boolean;
    isLoadingOlder: boolean;
    typingParticipants: ChatParticipant[];
    onLoadOlder: () => void;
    onPreviewImage?: (keyOrUrl: string) => void;
}

function getDateLabel(isoDate: string): string {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return "";

    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year:
            date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
}

export function ChatMessageList({
    messages,
    participants,
    currentUserId,
    hasMore,
    isLoadingMessages,
    isLoadingOlder,
    typingParticipants,
    onLoadOlder,
    onPreviewImage,
}: ChatMessageListProps) {
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
    const prevMessageCountRef = useRef<number>(0);

    const participantById = useMemo(
        () => new Map(participants.map((p) => [p.userId, p])),
        [participants]
    );

    const otherParticipantsLastReadMs = useMemo(() => {
        const timestamps = participants
            .filter((p) => p.userId !== currentUserId && p.lastReadAt)
            .map((p) => new Date(p.lastReadAt!).getTime())
            .filter((ms) => !Number.isNaN(ms));

        return timestamps.length > 0 ? Math.max(...timestamps) : 0;
    }, [currentUserId, participants]);

    useEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;

        const isInitialLoad = prevMessageCountRef.current === 0 && messages.length > 0;
        const addedAtEnd = messages.length > prevMessageCountRef.current;
        const nearBottom =
            container.scrollHeight - container.scrollTop - container.clientHeight <
            140;

        if (isInitialLoad || (addedAtEnd && nearBottom)) {
            bottomAnchorRef.current?.scrollIntoView({
                behavior: isInitialLoad ? "auto" : "smooth",
            });
        }

        prevMessageCountRef.current = messages.length;
    }, [messages.length, typingParticipants.length]);

    if (isLoadingMessages && messages.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-gray-500 gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                <p className="text-xs font-medium">Loading conversation...</p>
            </div>
        );
    }

    if (messages.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                    <MessageSquare size={22} />
                </div>
                <p className="text-sm font-bold text-gray-900">No messages yet</p>
                <p className="text-xs text-gray-500 mt-1 max-w-[240px]">
                    Send a message to coordinate appointment timing, repair details, or questions.
                </p>
            </div>
        );
    }

    return (
        <div
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gradient-to-b from-slate-50/70 to-white"
        >
            {hasMore && (
                <div className="flex justify-center pb-2">
                    <button
                        type="button"
                        onClick={onLoadOlder}
                        disabled={isLoadingOlder}
                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 shadow-2xs transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                        {isLoadingOlder && (
                            <Loader2 size={12} className="animate-spin" />
                        )}
                        {isLoadingOlder ? "Loading..." : "Load earlier messages"}
                    </button>
                </div>
            )}

            {messages.map((message, index) => {
                const dateLabel = getDateLabel(message.createdAt);
                const previousMessage = index > 0 ? messages[index - 1] : null;
                const previousDateLabel = previousMessage
                    ? getDateLabel(previousMessage.createdAt)
                    : "";
                const showDateDivider = Boolean(
                    dateLabel && dateLabel !== previousDateLabel
                );

                const isOwn = message.senderId === currentUserId;
                const showSenderHeader =
                    !previousMessage ||
                    previousMessage.senderId !== message.senderId ||
                    previousMessage.messageType === "SYSTEM" ||
                    showDateDivider;

                const senderProfile = participantById.get(message.senderId);
                const msgCreatedMs = new Date(message.createdAt).getTime();
                const isSeenByOther =
                    isOwn &&
                    !message.optimisticStatus &&
                    otherParticipantsLastReadMs > 0 &&
                    !Number.isNaN(msgCreatedMs) &&
                    msgCreatedMs <= otherParticipantsLastReadMs;

                return (
                    <div key={message.id || message.clientMessageId || index}>
                        {showDateDivider && (
                            <div className="flex items-center justify-center my-3">
                                <span className="px-2.5 py-0.5 rounded-full bg-gray-200/70 text-[10px] font-bold text-gray-600 uppercase tracking-wider">
                                    {dateLabel}
                                </span>
                            </div>
                        )}

                        <ChatMessageBubble
                            message={message}
                            isOwn={isOwn}
                            senderDisplayName={senderProfile?.name}
                            isSeenByOther={isSeenByOther}
                            showSenderHeader={showSenderHeader}
                            onPreviewImage={onPreviewImage}
                        />
                    </div>
                );
            })}

            {typingParticipants.length > 0 && (
                <div className="flex items-center gap-2 px-2 py-1 text-xs text-gray-500">
                    <span className="inline-flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" />
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:120ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:240ms]" />
                    </span>
                    <span className="italic">
                        {typingParticipants.map((p) => p.name).join(", ")}{" "}
                        {typingParticipants.length === 1 ? "is" : "are"} typing...
                    </span>
                </div>
            )}

            <div ref={bottomAnchorRef} />
        </div>
    );
}
