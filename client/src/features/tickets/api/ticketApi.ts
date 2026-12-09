import { api } from "@/services/axios";
import type { PaginatedResponse } from "@/shared/dtos/PaginatedResponse";
import type {
    AdminTicketsResponse,
    CreateTicketDTO,
    LinkableResourceItem,
    LogPhoneCallDTO,
    RequestCallbackDTO,
    Ticket,
    TicketCallLog,
    TicketCategory,
    TicketPriority,
    TicketReporterRole,
    TicketStatus,
    TicketUserSummary,
} from "../types/ticket.types";

export const ticketApi = {
    // Customer / Provider endpoints
    createTicket: (data: CreateTicketDTO) =>
        api.post<{ success: boolean; message: string; data: Ticket }>(
            "/tickets",
            data
        ),

    getMyTickets: (params?: {
        portalRole?: TicketReporterRole;
        status?: TicketStatus;
        category?: TicketCategory;
        search?: string;
        page?: number;
        limit?: number;
    }) => {
        const query = new URLSearchParams();
        if (params?.portalRole) query.set("portalRole", params.portalRole);
        if (params?.status) query.set("status", params.status);
        if (params?.category) query.set("category", params.category);
        if (params?.search) query.set("search", params.search);
        if (params?.page) query.set("page", String(params.page));
        if (params?.limit) query.set("limit", String(params.limit));
        const qs = query.toString();
        return api.get<{
            success: boolean;
            message: string;
            data: PaginatedResponse<Ticket>;
        }>(`/tickets/my${qs ? `?${qs}` : ""}`);
    },

    getLinkableResources: (
        category: TicketCategory,
        reporterRole: TicketReporterRole
    ) =>
        api.get<{
            success: boolean;
            message: string;
            data: LinkableResourceItem[];
        }>(
            `/tickets/linkable-resources?category=${encodeURIComponent(
                category
            )}&reporterRole=${encodeURIComponent(reporterRole)}`
        ),

    getTicketById: (ticketId: string) =>
        api.get<{ success: boolean; message: string; data: Ticket }>(
            `/tickets/${ticketId}`
        ),

    updateStatusByUser: (
        ticketId: string,
        data: { status: TicketStatus; reason?: string }
    ) =>
        api.patch<{ success: boolean; message: string; data: Ticket }>(
            `/tickets/${ticketId}/status`,
            data
        ),

    requestCallback: (ticketId: string, data: RequestCallbackDTO) =>
        api.post<{ success: boolean; message: string; data: TicketCallLog }>(
            `/tickets/${ticketId}/calls/callback`,
            data
        ),

    getCallLogs: (ticketId: string) =>
        api.get<{ success: boolean; message: string; data: TicketCallLog[] }>(
            `/tickets/${ticketId}/calls`
        ),

    // Admin Resolution Center endpoints
    getAdminAgents: () =>
        api.get<{
            success: boolean;
            message: string;
            data: TicketUserSummary[];
        }>("/tickets/admin/agents"),

    getAdminTickets: (params?: {
        status?: TicketStatus;
        category?: TicketCategory;
        priority?: TicketPriority;
        assignedAdminId?: string;
        search?: string;
        page?: number;
        limit?: number;
    }) => {
        const query = new URLSearchParams();
        if (params?.status) query.set("status", params.status);
        if (params?.category) query.set("category", params.category);
        if (params?.priority) query.set("priority", params.priority);
        if (params?.assignedAdminId) {
            query.set("assignedAdminId", params.assignedAdminId);
        }
        if (params?.search) query.set("search", params.search);
        if (params?.page) query.set("page", String(params.page));
        if (params?.limit) query.set("limit", String(params.limit));
        const qs = query.toString();
        return api.get<{
            success: boolean;
            message: string;
            data: AdminTicketsResponse;
        }>(`/tickets/admin${qs ? `?${qs}` : ""}`);
    },

    getAdminTicketById: (ticketId: string) =>
        api.get<{ success: boolean; message: string; data: Ticket }>(
            `/tickets/admin/${ticketId}`
        ),

    assignTicket: (ticketId: string, assignedAdminId: string) =>
        api.patch<{ success: boolean; message: string; data: Ticket }>(
            `/tickets/admin/${ticketId}/assign`,
            { assignedAdminId }
        ),

    updateStatusByAdmin: (
        ticketId: string,
        data: {
            status: TicketStatus;
            resolutionSummary?: string;
            reason?: string;
        }
    ) =>
        api.patch<{ success: boolean; message: string; data: Ticket }>(
            `/tickets/admin/${ticketId}/status`,
            data
        ),

    updatePriority: (ticketId: string, priority: TicketPriority) =>
        api.patch<{ success: boolean; message: string; data: Ticket }>(
            `/tickets/admin/${ticketId}/priority`,
            { priority }
        ),

    addInternalNote: (ticketId: string, content: string) =>
        api.post<{ success: boolean; message: string; data: Ticket }>(
            `/tickets/admin/${ticketId}/internal-notes`,
            { content }
        ),

    toggleMediation: (ticketId: string, includeCounterpartyInChat: boolean) =>
        api.patch<{ success: boolean; message: string; data: Ticket }>(
            `/tickets/admin/${ticketId}/mediation`,
            { includeCounterpartyInChat }
        ),

    logPhoneCall: (ticketId: string, data: LogPhoneCallDTO) =>
        api.post<{ success: boolean; message: string; data: TicketCallLog }>(
            `/tickets/admin/${ticketId}/calls/log`,
            data
        ),

    getAdminCallLogs: (ticketId: string) =>
        api.get<{ success: boolean; message: string; data: TicketCallLog[] }>(
            `/tickets/admin/${ticketId}/calls`
        ),
};
