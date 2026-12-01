export type ChatContextType = "ORDER" | "DISPUTE";

export type ChatParticipantRole = "CUSTOMER" | "PROVIDER" | "ADMIN";

export type ChatMessageType = "TEXT" | "IMAGE" | "SYSTEM";

export type ConversationStatus = "ACTIVE" | "LOCKED" | "ARCHIVED";

export interface ChatAttachment {
    key: string;
    fileName?: string;
    mimeType?: string;
    previewUrl?: string;
}

export interface ChatParticipant {
    userId: string;
    role: ChatParticipantRole;
    name: string;
    avatarUrl: string | null;
    joinedAt: string;
    lastReadAt?: string;
}

export interface LastMessagePreview {
    content: string;
    senderId: string;
    senderRole: ChatParticipantRole;
    messageType: ChatMessageType;
    createdAt: string;
}

export interface ChatConversation {
    id: string;
    contextType: ChatContextType;
    contextId: string;
    status: ConversationStatus;
    isWritable: boolean;
    viewerRole?: ChatParticipantRole;
    title: string;
    subtitle?: string;
    participants: ChatParticipant[];
    lastMessage?: LastMessagePreview;
    unreadCount: number;
    metadata?: Record<string, unknown>;
    createdAt?: string;
    updatedAt?: string;
}

export interface ChatMessage {
    id: string;
    conversationId: string;
    senderId: string;
    senderRole: ChatParticipantRole;
    senderName?: string;
    messageType: ChatMessageType;
    content: string;
    attachments?: ChatAttachment[];
    clientMessageId?: string;
    createdAt: string;
    optimisticStatus?: "sending" | "failed";
}

export interface GetConversationMessagesResponse {
    conversation: ChatConversation;
    items: ChatMessage[];
    hasMore: boolean;
    nextCursor?: string;
}

export interface SendChatMessageDTO {
    content?: string;
    messageType?: "TEXT" | "IMAGE";
    attachments?: Array<{
        key: string;
        fileName?: string;
        mimeType?: string;
    }>;
    clientMessageId?: string;
}

export interface ChatMessageSentSocketPayload {
    conversationId: string;
    contextType: ChatContextType;
    contextId: string;
    participantUserIds: string[];
    message: ChatMessage;
}

export interface ChatConversationReadSocketPayload {
    conversationId: string;
    contextType: ChatContextType;
    contextId: string;
    participantUserIds: string[];
    readByUserId: string;
    readAt: string;
}

export interface ChatConversationUpdatedSocketPayload {
    conversationId: string;
    contextType: ChatContextType;
    contextId: string;
    participantUserIds: string[];
    status: ConversationStatus;
    isWritable: boolean;
    metadata?: Record<string, unknown>;
}

export interface ChatTypingSocketPayload {
    conversationId: string;
    userId: string;
    isTyping: boolean;
}
