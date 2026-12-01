import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import { ITicketActivity, ITicketInternalNote, Ticket } from "../entities/Ticket";
import { TicketCategory } from "../enums/TicketCategory";
import { TicketPriority } from "../enums/TicketPriority";
import { TicketReporterRole } from "../enums/TicketReporterRole";
import { TicketStatus } from "../enums/TicketStatus";

export interface CreateTicketInput {
    ticketNumber: string;
    reporterId: string;
    reporterRole: TicketReporterRole;
    category: TicketCategory;
    referenceId?: string;
    referenceLabel?: string;
    referenceSnapshot?: Record<string, unknown>;
    counterpartyUserId?: string;
    includeCounterpartyInChat?: boolean;
    subject: string;
    description: string;
    attachments?: string[];
    priority?: TicketPriority;
    status?: TicketStatus;
    activities?: ITicketActivity[];
}

export interface TicketFilterOptions {
    status?: TicketStatus;
    category?: TicketCategory;
    priority?: TicketPriority;
    reporterRole?: TicketReporterRole;
    portalRole?: TicketReporterRole;
    assignedAdminId?: string;
    unassignedOnly?: boolean;
    search?: string;
    page?: number;
    limit?: number;
}

export interface TicketQueueStats {
    total: number;
    open: number;
    working: number;
    waitingOnUser: number;
    resolved: number;
    closed: number;
    unassigned: number;
    urgent: number;
}

export interface ITicketRepository {
    create(input: CreateTicketInput): Promise<Ticket>;
    findById(id: string): Promise<Ticket | null>;
    findByTicketNumber(ticketNumber: string): Promise<Ticket | null>;
    findByReporterId(
        reporterId: string,
        options?: TicketFilterOptions
    ): Promise<PaginatedResult<Ticket>>;
    findAccessibleForUser(
        userId: string,
        options?: TicketFilterOptions
    ): Promise<PaginatedResult<Ticket>>;
    findAllForAdmin(
        options?: TicketFilterOptions
    ): Promise<PaginatedResult<Ticket> & { stats: TicketQueueStats }>;
    updateById(
        id: string,
        updates: Partial<Ticket>,
        pushActivity?: ITicketActivity,
        pushInternalNote?: ITicketInternalNote
    ): Promise<Ticket | null>;
}
