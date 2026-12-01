import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import { Conversation, ILastMessagePreview } from "../entities/Conversation";
import { ChatContextType } from "../enums/ChatContextType";
import { ChatParticipantRole } from "../enums/ChatParticipantRole";
import { ConversationStatus } from "../enums/ConversationStatus";

export interface CreateConversationParticipantInput {
    userId: string;
    role: ChatParticipantRole;
    joinedAt?: Date;
    lastReadAt?: Date;
}

export interface CreateConversationInput {
    contextType: ChatContextType;
    contextId: string;
    participants: CreateConversationParticipantInput[];
    status?: ConversationStatus;
    metadata?: Record<string, unknown>;
}

export interface GetConversationsByUserOptions {
    contextType?: ChatContextType;
    page?: number;
    limit?: number;
}

export interface IConversationRepository {
    findById(id: string): Promise<Conversation | null>;
    findByContext(contextType: ChatContextType, contextId: string): Promise<Conversation | null>;
    createOrGetByContext(
        input: CreateConversationInput
    ): Promise<{ conversation: Conversation; created: boolean }>;
    findByParticipantUserId(
        userId: string,
        options?: GetConversationsByUserOptions
    ): Promise<PaginatedResult<Conversation>>;
    syncParticipants(
        conversationId: string,
        participants: CreateConversationParticipantInput[],
        status?: ConversationStatus,
        metadata?: Record<string, unknown>
    ): Promise<Conversation | null>;
    updateLastMessage(
        conversationId: string,
        lastMessage: ILastMessagePreview,
        senderId: string,
        readAt: Date
    ): Promise<Conversation | null>;
    updateParticipantLastRead(
        conversationId: string,
        userId: string,
        readAt: Date
    ): Promise<Conversation | null>;
}
