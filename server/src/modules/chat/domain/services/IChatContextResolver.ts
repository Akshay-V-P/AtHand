import { UserRole } from "../../../auth/domain/enum/UserRole";
import { ChatContextType } from "../enums/ChatContextType";
import { ChatParticipantRole } from "../enums/ChatParticipantRole";
import { ConversationStatus } from "../enums/ConversationStatus";

export interface ChatRequester {
    userId: string;
    roles: UserRole[];
}

export interface ResolvedChatParticipant {
    userId: string;
    role: ChatParticipantRole;
}

export interface ResolvedChatContext {
    contextType: ChatContextType;
    contextId: string;
    participants: ResolvedChatParticipant[];
    requesterRole: ChatParticipantRole;
    isWritable: boolean;
    status: ConversationStatus;
    title: string;
    subtitle?: string;
    metadata?: Record<string, unknown>;
}

export interface IChatContextResolver {
    supports(contextType: ChatContextType): boolean;
    resolve(contextId: string, requester: ChatRequester): Promise<ResolvedChatContext>;
    resolveParticipants?(
        contextId: string
    ): Promise<Omit<ResolvedChatContext, "requesterRole"> | null>;
}
