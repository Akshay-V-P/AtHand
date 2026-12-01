export type TicketCategory =
    | "ORDER"
    | "TRANSACTION"
    | "WALLET"
    | "PAYMENT"
    | "ACCOUNT"
    | "GENERAL";

export type TicketReporterRole = "CUSTOMER" | "PROVIDER";

export type TicketStatus =
    | "OPEN"
    | "WORKING"
    | "WAITING_ON_USER"
    | "RESOLVED"
    | "CLOSED";

export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type TicketCallType =
    | "OUTBOUND_PHONE"
    | "INBOUND_PHONE"
    | "CALLBACK_REQUEST";

export type TicketCallOutcome =
    | "REQUESTED"
    | "CONNECTED"
    | "NO_ANSWER"
    | "COMPLETED";

export interface TicketUserSummary {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    avatarUrl: string | null;
    businessName?: string;
}

export interface TicketActivity {
    id?: string;
    type: string;
    actorId: string;
    actorRole: string;
    actorName?: string;
    message: string;
    metadata?: Record<string, unknown>;
    createdAt: string;
}

export interface TicketInternalNote {
    id?: string;
    authorId: string;
    authorName?: string;
    content: string;
    createdAt: string;
}

export interface TicketCallLog {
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

export interface Ticket {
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
    activities: TicketActivity[];
    internalNotes?: TicketInternalNote[];
    createdAt?: string;
    updatedAt?: string;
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

export interface AdminTicketsResponse {
    items: Ticket[];
    totalItems: number;
    page: number;
    limit: number;
    totalPages: number;
    stats: TicketQueueStats;
}

export interface LinkableResourceItem {
    id: string;
    label: string;
    subtitle: string;
    status?: string;
    amount?: number;
    createdAt?: string;
}

export interface CreateTicketDTO {
    reporterRole: TicketReporterRole;
    category: TicketCategory;
    referenceId?: string;
    subject: string;
    description: string;
    attachments?: string[];
    priority?: TicketPriority;
}

export interface RequestCallbackDTO {
    phoneNumber: string;
    preferredTime?: string;
    notes?: string;
}

export interface LogPhoneCallDTO {
    targetRole: "CUSTOMER" | "PROVIDER";
    phoneNumber: string;
    callType: TicketCallType;
    outcome: TicketCallOutcome;
    durationSeconds?: number;
    notes?: string;
}
