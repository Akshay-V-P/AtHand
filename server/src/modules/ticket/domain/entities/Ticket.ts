import { TicketCategory } from "../enums/TicketCategory";
import { TicketPriority } from "../enums/TicketPriority";
import { TicketReporterRole } from "../enums/TicketReporterRole";
import { TicketStatus } from "../enums/TicketStatus";

export interface ITicketActivity {
    id?: string;
    type:
        | "CREATED"
        | "STATUS_CHANGED"
        | "ASSIGNED"
        | "PRIORITY_CHANGED"
        | "MEDIATION_TOGGLED"
        | "CALL_LOGGED"
        | "CALLBACK_REQUESTED";
    actorId: string;
    actorRole: string;
    actorName?: string;
    message: string;
    metadata?: Record<string, unknown>;
    createdAt: Date;
}

export interface ITicketInternalNote {
    id?: string;
    authorId: string;
    authorName?: string;
    content: string;
    createdAt: Date;
}

export interface Ticket {
    id?: string;
    ticketNumber: string;
    reporterId: string;
    reporterRole: TicketReporterRole;
    category: TicketCategory;
    referenceId?: string;
    referenceLabel?: string;
    referenceSnapshot?: Record<string, unknown>;
    counterpartyUserId?: string;
    includeCounterpartyInChat: boolean;
    subject: string;
    description: string;
    attachments: string[];
    priority: TicketPriority;
    status: TicketStatus;
    assignedAdminId?: string;
    assignedByAdminId?: string;
    assignedAt?: Date;
    resolutionSummary?: string;
    resolvedAt?: Date;
    closedAt?: Date;
    activities: ITicketActivity[];
    internalNotes: ITicketInternalNote[];
    createdAt?: Date;
    updatedAt?: Date;
}
