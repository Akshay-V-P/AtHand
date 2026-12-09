import { ChatContextType } from "../enums/ChatContextType";
import { ChatMessageType } from "../enums/ChatMessageType";
import { ChatParticipantRole } from "../enums/ChatParticipantRole";
import { ConversationStatus } from "../enums/ConversationStatus";

export interface IConversationParticipant {
    userId: string;
    role: ChatParticipantRole;
    joinedAt: Date;
    lastReadAt?: Date;
}

export interface ILastMessagePreview {
    content: string;
    senderId: string;
    senderRole: ChatParticipantRole;
    messageType: ChatMessageType;
    createdAt: Date;
}

export interface Conversation {
    id?: string;
    contextType: ChatContextType;
    contextId: string;
    participants: IConversationParticipant[];
    lastMessage?: ILastMessagePreview;
    status: ConversationStatus;
    metadata?: Record<string, unknown>;
    createdAt?: Date;
    updatedAt?: Date;
}
