import { ChatParticipantRole } from "../../../chat/domain/enums/ChatParticipantRole";
import { Ticket } from "../../domain/entities/Ticket";

export interface ITicketChatSyncService {
    syncTicketConversation(ticket: Ticket): Promise<void>;
    appendSystemMessage(params: {
        ticket: Ticket;
        actorId: string;
        actorRole: ChatParticipantRole;
        content: string;
    }): Promise<void>;
}
