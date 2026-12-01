import { ChatMessageType } from "../enums/ChatMessageType";
import { ChatParticipantRole } from "../enums/ChatParticipantRole";

export interface IChatAttachment {
    key: string;
    fileName?: string;
    mimeType?: string;
}

export interface ChatMessage {
    id?: string;
    conversationId: string;
    senderId: string;
    senderRole: ChatParticipantRole;
    messageType: ChatMessageType;
    content: string;
    attachments?: IChatAttachment[];
    clientMessageId?: string;
    createdAt?: Date;
    updatedAt?: Date;
}
