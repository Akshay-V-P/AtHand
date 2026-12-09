import { ChatMessage, IChatAttachment } from "../entities/ChatMessage";
import { ChatMessageType } from "../enums/ChatMessageType";
import { ChatParticipantRole } from "../enums/ChatParticipantRole";

export interface CreateChatMessageInput {
    conversationId: string;
    senderId: string;
    senderRole: ChatParticipantRole;
    messageType: ChatMessageType;
    content: string;
    attachments?: IChatAttachment[];
    clientMessageId?: string;
}

export interface GetMessagesOptions {
    before?: string;
    limit?: number;
}

export interface PaginatedChatMessages {
    items: ChatMessage[];
    hasMore: boolean;
    nextCursor?: string;
}

export interface IChatMessageRepository {
    create(input: CreateChatMessageInput): Promise<ChatMessage>;
    findByClientMessageId(
        conversationId: string,
        clientMessageId: string
    ): Promise<ChatMessage | null>;
    findPaginatedByConversationId(
        conversationId: string,
        options?: GetMessagesOptions
    ): Promise<PaginatedChatMessages>;
    countUnreadMessages(
        conversationId: string,
        recipientUserId: string,
        afterDate?: Date
    ): Promise<number>;
}
