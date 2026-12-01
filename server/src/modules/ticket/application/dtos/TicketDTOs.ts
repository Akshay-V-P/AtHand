import { TicketCallOutcome } from "../../domain/enums/TicketCallOutcome";
import { TicketCallType } from "../../domain/enums/TicketCallType";
import { TicketCategory } from "../../domain/enums/TicketCategory";
import { TicketPriority } from "../../domain/enums/TicketPriority";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { TicketStatus } from "../../domain/enums/TicketStatus";
import { TicketQueueStats } from "../../domain/repositories/ITicketRepository";
import { TicketUserSummary } from "../ports/ITicketUserDirectory";

export interface TicketActivityDTO {
    id?: string;
    type: string;
    actorId: string;
    actorRole: string;
    actorName?: string;
    message: string;
    metadata?: Record<string, unknown>;
    createdAt: string;
}

export interface TicketInternalNoteDTO {
    id?: string;
    authorId: string;
    authorName?: string;
    content: string;
    createdAt: string;
}

export interface TicketCallLogDTO {
    id: string;
    ticketId: string;
    actorId: string;
    actorRole: string;
    actorName?: string;
    targetUserId?: string;
    targetRole?: string;
    targetName?: string;
    phoneNumber?: string;
    callType: TicketCallType;
    outcome: TicketCallOutcome;
    preferredTime?: string;
    durationSeconds?: number;
    notes?: string;
    createdAt: string;
}

export interface TicketResponseDTO {
    id: string;
    ticketNumber: string;
    reporterId: string;
    reporterRole: TicketReporterRole;
    reporter?: TicketUserSummary;
    category: TicketCategory;
    referenceId?: string;
    referenceLabel?: string;
    referenceSnapshot?: Record<string, unknown>;
    counterpartyUserId?: string;
    counterparty?: TicketUserSummary;
    includeCounterpartyInChat: boolean;
    subject: string;
    description: string;
    attachments: string[];
    priority: TicketPriority;
    status: TicketStatus;
    assignedAdminId?: string;
    assignedAdmin?: TicketUserSummary;
    assignedByAdminId?: string;
    assignedAt?: string;
    resolutionSummary?: string;
    resolvedAt?: string;
    closedAt?: string;
    activities: TicketActivityDTO[];
    internalNotes?: TicketInternalNoteDTO[];
    createdAt?: string;
    updatedAt?: string;
}

export interface CreateTicketDTO {
    reporterId: string;
    reporterRole: TicketReporterRole;
    category: TicketCategory;
    referenceId?: string;
    subject: string;
    description: string;
    attachments?: string[];
    priority?: TicketPriority;
}

export interface GetMyTicketsDTO {
    reporterId: string;
    portalRole?: TicketReporterRole;
    status?: TicketStatus;
    category?: TicketCategory;
    search?: string;
    page?: number;
    limit?: number;
}

export interface GetAdminTicketsDTO {
    status?: TicketStatus;
    category?: TicketCategory;
    priority?: TicketPriority;
    assignedAdminId?: string;
    unassignedOnly?: boolean;
    search?: string;
    page?: number;
    limit?: number;
}

export interface AdminTicketsResultDTO {
    items: TicketResponseDTO[];
    totalItems: number;
    page: number;
    limit: number;
    totalPages: number;
    stats: TicketQueueStats;
}

export interface AssignTicketDTO {
    ticketId: string;
    assignedAdminId: string;
    assignedByAdminId: string;
}

export interface UpdateTicketStatusDTO {
    ticketId: string;
    actorId: string;
    isAdmin: boolean;
    status: TicketStatus;
    resolutionSummary?: string;
    reason?: string;
}

export interface UpdateTicketPriorityDTO {
    ticketId: string;
    adminId: string;
    priority: TicketPriority;
}

export interface AddTicketInternalNoteDTO {
    ticketId: string;
    adminId: string;
    content: string;
}

export interface ToggleCounterpartyMediationDTO {
    ticketId: string;
    adminId: string;
    includeCounterpartyInChat: boolean;
}

export interface RequestCallbackDTO {
    ticketId: string;
    userId: string;
    phoneNumber: string;
    preferredTime?: string;
    notes?: string;
}

export interface LogPhoneCallDTO {
    ticketId: string;
    adminId: string;
    targetRole: "CUSTOMER" | "PROVIDER";
    phoneNumber: string;
    callType: TicketCallType;
    outcome: TicketCallOutcome;
    durationSeconds?: number;
    notes?: string;
}
