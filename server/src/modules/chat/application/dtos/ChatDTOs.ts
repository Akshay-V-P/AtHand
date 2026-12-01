import { UserRole } from "../../../auth/domain/enum/UserRole";
import { ChatContextType } from "../../domain/enums/ChatContextType";
import { ChatMessageType } from "../../domain/enums/ChatMessageType";
import { ChatParticipantRole } from "../../domain/enums/ChatParticipantRole";
import { ConversationStatus } from "../../domain/enums/ConversationStatus";
import { ParticipantProfileDTO } from "../ports/IParticipantProfileLoader";

export interface LastMessageDTO {
    content: string;
    senderId: string;
    senderRole: ChatParticipantRole;
    messageType: ChatMessageType;
    createdAt: string;
}

export interface ConversationResponseDTO {
    id: string;
    contextType: ChatContextType;
    contextId: string;
    status: ConversationStatus;
    isWritable: boolean;
    viewerRole?: ChatParticipantRole;
    title: string;
    subtitle?: string;
    participants: ParticipantProfileDTO[];
    lastMessage?: LastMessageDTO;
    unreadCount: number;
    metadata?: Record<string, unknown>;
    createdAt?: string;
    updatedAt?: string;
}

export interface ChatAttachmentDTO {
    key: string;
    fileName?: string;
    mimeType?: string;
}

export interface ChatMessageResponseDTO {
    id: string;
    conversationId: string;
    senderId: string;
    senderRole: ChatParticipantRole;
    senderName?: string;
    messageType: ChatMessageType;
    content: string;
    attachments?: ChatAttachmentDTO[];
    clientMessageId?: string;
    createdAt: string;
}

export interface GetOrCreateConversationDTO {
    contextType: ChatContextType;
    contextId: string;
    userId: string;
    roles: UserRole[];
}

export interface GetUserConversationsDTO {
    userId: string;
    contextType?: ChatContextType;
    page?: number;
    limit?: number;
}

export interface GetConversationMessagesDTO {
    conversationId: string;
    userId: string;
    before?: string;
    limit?: number;
}

export interface GetConversationMessagesResultDTO {
    conversation: ConversationResponseDTO;
    items: ChatMessageResponseDTO[];
    hasMore: boolean;
    nextCursor?: string;
}

export interface SendMessageDTO {
    conversationId: string;
    senderId: string;
    roles: UserRole[];
    messageType?: ChatMessageType;
    content?: string;
    attachments?: ChatAttachmentDTO[];
    clientMessageId?: string;
}

export interface MarkConversationReadDTO {
    conversationId: string;
    userId: string;
}

export interface CreateChatUploadUrlDTO {
    fileName: string;
    fileType: string;
}
