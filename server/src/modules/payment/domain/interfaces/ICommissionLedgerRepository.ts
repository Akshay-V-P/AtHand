import { CommissionChargeType, PlatformCommissionLedger } from "../entities/PlatformCommissionLedger";

export interface CommissionLedgerFilter {
    page: number;
    limit: number;
    categoryId?: string;
    providerId?: string;
    status?: string;
    startDate?: Date;
    endDate?: Date;
    search?: string;
}

export interface PaginatedCommissionLedgerResult {
    items: PlatformCommissionLedger[];
    total: number;
    page: number;
    totalPages: number;
}

export interface PlatformFinancialSummary {
    totalGrossAmount: number;
    totalCommissionAmount: number;
    totalProviderEarnings: number;
    totalAllocations: number;
    totalRefundedAmount: number;
    totalPartsAmount?: number;
    totalLabourAmount?: number;
    totalPartsCommissionAmount?: number;
    totalLabourCommissionAmount?: number;
}

export type TopProvidersSortBy =
    | "providerEarnings"
    | "commissionAmount"
    | "grossAmount"
    | "totalOrders";

export interface TopProvidersFilter {
    page: number;
    limit: number;
    startDate?: Date;
    endDate?: Date;
    search?: string;
    sortBy?: TopProvidersSortBy;
}

export interface TopProviderSummary {
    providerId: string;
    providerUserId: string;
    businessName: string;
    contactPerson?: string;
    email?: string;
    profilePhotoUrl?: string;
    city?: string;
    status?: string;
    totalOrders: number;
    totalGrossAmount: number;
    totalProviderEarnings: number;
    totalCommissionAmount: number;
    totalRefundedAmount: number;
    effectiveCommissionRate: number;
}

export interface PaginatedTopProvidersResult {
    items: TopProviderSummary[];
    total: number;
    page: number;
    totalPages: number;
}

export type AdminFinanceReportScope = "all" | "ledger" | "providers";

export interface CommissionLedgerReportFilter {
    categoryId?: string;
    providerId?: string;
    status?: string;
    startDate?: Date;
    endDate?: Date;
    search?: string;
    maxRows?: number;
}

export interface TopProvidersReportFilter {
    startDate?: Date;
    endDate?: Date;
    search?: string;
    sortBy?: TopProvidersSortBy;
    maxRows?: number;
}

export interface ReportLedgerResult {
    items: PlatformCommissionLedger[];
    total: number;
    truncated: boolean;
}

export interface ReportTopProvidersResult {
    items: TopProviderSummary[];
    total: number;
    truncated: boolean;
}

export interface ICommissionLedgerRepository {
    create(data: Omit<PlatformCommissionLedger, "id">): Promise<PlatformCommissionLedger>;
    findById(id: string): Promise<PlatformCommissionLedger | null>;
    findByOrderId(orderId: string): Promise<PlatformCommissionLedger | null>;
    findByOrderIdAndChargeType?(orderId: string, chargeType: CommissionChargeType): Promise<PlatformCommissionLedger | null>;
    findByPaymentId(paymentId: string): Promise<PlatformCommissionLedger | null>;
    update(id: string, data: Partial<PlatformCommissionLedger>): Promise<PlatformCommissionLedger | null>;
    findAll(filter: CommissionLedgerFilter): Promise<PaginatedCommissionLedgerResult>;
    findAllForReport(filter: CommissionLedgerReportFilter): Promise<ReportLedgerResult>;
    getFinancialSummary(startDate?: Date, endDate?: Date): Promise<PlatformFinancialSummary>;
    getTopProviders(filter: TopProvidersFilter): Promise<PaginatedTopProvidersResult>;
    getTopProvidersForReport(filter: TopProvidersReportFilter): Promise<ReportTopProvidersResult>;
}
