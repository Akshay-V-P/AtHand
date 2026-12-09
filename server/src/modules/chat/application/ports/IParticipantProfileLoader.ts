import { IConversationParticipant } from "../../domain/entities/Conversation";
import { ChatParticipantRole } from "../../domain/enums/ChatParticipantRole";

export interface ParticipantProfileDTO {
    userId: string;
    role: ChatParticipantRole;
    name: string;
    avatarUrl: string | null;
    joinedAt: string;
    lastReadAt?: string;
}

export interface IParticipantProfileLoader {
    loadProfiles(participants: IConversationParticipant[]): Promise<ParticipantProfileDTO[]>;
}
