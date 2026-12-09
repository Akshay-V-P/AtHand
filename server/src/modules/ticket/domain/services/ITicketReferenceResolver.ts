import { TicketCategory } from "../enums/TicketCategory";
import { TicketReporterRole } from "../enums/TicketReporterRole";

export interface ResolvedTicketReference {
    referenceId?: string;
    referenceLabel: string;
    referenceSnapshot: Record<string, unknown>;
    counterpartyUserId?: string;
}

export interface LinkableResourceItem {
    id: string;
    label: string;
    subtitle: string;
    status?: string;
    amount?: number;
    createdAt?: string;
}

export interface ITicketReferenceResolver {
    resolveReference(params: {
        category: TicketCategory;
        referenceId?: string;
        reporterId: string;
        reporterRole: TicketReporterRole;
    }): Promise<ResolvedTicketReference>;

    listLinkableResources(params: {
        category: TicketCategory;
        reporterId: string;
        reporterRole: TicketReporterRole;
    }): Promise<LinkableResourceItem[]>;
}
