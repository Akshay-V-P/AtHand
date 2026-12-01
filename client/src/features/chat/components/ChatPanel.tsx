import { useState } from "react";
import { MessageSquare, X } from "lucide-react";
import PresignedImage from "@/shared/components/PresignedImage";
import { useChat } from "../hooks/useChat";
import type { ChatContextType } from "../types/chat.types";
import { ChatInput } from "./ChatInput";
import { ChatMessageList } from "./ChatMessageList";

export interface ChatPanelProps {
    contextType: ChatContextType;
    contextId: string;
    title?: string;
    subtitle?: string;
    isActive?: boolean;
    onClose?: () => void;
    className?: string;
}

export function ChatPanel({
    contextType,
    contextId,
    title,
    subtitle,
    isActive = true,
    onClose,
    className = "h-full",
}: ChatPanelProps) {
    const [previewImageSrc, setPreviewImageSrc] = useState<string | null>(null);

    const {
        conversation,
        messages,
        currentUserId,
        hasMore,
        isLoadingConversation,
        isLoadingMessages,
        isLoadingOlder,
        isSending,
        typingParticipants,
        loadOlderMessages,
        sendMessage,
        emitTyping,
    } = useChat({
        contextType,
        contextId,
        enabled: Boolean(contextId),
        isActive,
    });

    const otherParticipants = (conversation?.participants ?? []).filter(
        (p) => p.userId !== currentUserId
    );
    const resolvedTitle =
        title ||
        (otherParticipants.length === 1
            ? otherParticipants[0].name
            : conversation?.title || "Conversation");
    const resolvedSubtitle =
        subtitle ||
        conversation?.subtitle ||
        (conversation?.title ? conversation.title : undefined);

    return (
        <div
            className={`flex flex-col bg-white overflow-hidden ${className}`}
        >
            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-gray-200/80 bg-white flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 font-bold text-sm shadow-2xs">
                        {otherParticipants.length === 1 &&
                        otherParticipants[0].avatarUrl ? (
                            <img
                                src={otherParticipants[0].avatarUrl}
                                alt={otherParticipants[0].name}
                                className="w-full h-full object-cover rounded-full"
                            />
                        ) : (
                            <MessageSquare size={18} />
                        )}
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-gray-900 truncate">
                                {resolvedTitle}
                            </h3>
                            {conversation && !conversation.isWritable && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600 uppercase">
                                    Closed
                                </span>
                            )}
                        </div>
                        {resolvedSubtitle && (
                            <p className="text-xs text-gray-500 truncate">
                                {resolvedSubtitle}
                            </p>
                        )}
                    </div>
                </div>

                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close chat"
                        className="p-2 rounded-full text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                    >
                        <X size={18} />
                    </button>
                )}
            </div>

            {/* Messages */}
            <ChatMessageList
                messages={messages}
                participants={conversation?.participants ?? []}
                currentUserId={currentUserId}
                hasMore={hasMore}
                isLoadingMessages={isLoadingConversation || isLoadingMessages}
                isLoadingOlder={isLoadingOlder}
                typingParticipants={typingParticipants}
                onLoadOlder={loadOlderMessages}
                onPreviewImage={(src) => setPreviewImageSrc(src)}
            />

            {/* Input */}
            {conversation ? (
                <ChatInput
                    isWritable={conversation.isWritable}
                    isSending={isSending}
                    disabledReason={
                        !conversation.isWritable && conversation.contextType === "ORDER"
                            ? String(
                                  conversation.metadata?.orderStatus || ""
                              ).toUpperCase() === "COMPLETED"
                                ? "This order is completed. You can view previous messages, but new messages are disabled."
                                : "This order is closed. You can view previous messages, but new messages are disabled."
                            : undefined
                    }
                    onSend={sendMessage}
                    onTypingChange={emitTyping}
                />
            ) : null}

            {/* Attachment Lightbox */}
            {previewImageSrc && (
                <div
                    className="fixed inset-0 z-120 bg-black/80 flex items-center justify-center p-4 cursor-pointer"
                    onClick={() => setPreviewImageSrc(null)}
                >
                    <div
                        className="relative max-w-3xl max-h-[85vh]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setPreviewImageSrc(null)}
                            aria-label="Close image preview"
                            className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-gray-900 shadow-lg flex items-center justify-center cursor-pointer hover:bg-gray-100 z-10"
                        >
                            <X size={16} />
                        </button>
                        {previewImageSrc.startsWith("blob:") ||
                        previewImageSrc.startsWith("http") ? (
                            <img
                                src={previewImageSrc}
                                alt="Attachment preview"
                                className="max-h-[80vh] w-auto rounded-2xl object-contain"
                            />
                        ) : (
                            <PresignedImage
                                src={previewImageSrc}
                                alt="Attachment preview"
                                className="max-h-[80vh] w-auto rounded-2xl object-contain"
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
