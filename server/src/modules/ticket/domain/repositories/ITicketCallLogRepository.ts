import { TicketCallLog } from "../entities/TicketCallLog";
import { TicketCallOutcome } from "../enums/TicketCallOutcome";
import { TicketCallType } from "../enums/TicketCallType";

export interface CreateTicketCallLogInput {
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
}

export interface ITicketCallLogRepository {
    create(input: CreateTicketCallLogInput): Promise<TicketCallLog>;
    findByTicketId(ticketId: string): Promise<TicketCallLog[]>;
}
