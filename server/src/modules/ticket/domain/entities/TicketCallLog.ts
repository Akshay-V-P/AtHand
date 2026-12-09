import { TicketCallOutcome } from "../enums/TicketCallOutcome";
import { TicketCallType } from "../enums/TicketCallType";

export interface TicketCallLog {
    id?: string;
    ticketId: string;
    actorId: string;
    actorRole: string;
    targetUserId?: string;
    targetRole?: string;
    phoneNumber: string;
    callType: TicketCallType;
    outcome: TicketCallOutcome;
    preferredTime?: string;
    durationSeconds?: number;
    notes?: string;
    createdAt?: Date;
    updatedAt?: Date;
}
