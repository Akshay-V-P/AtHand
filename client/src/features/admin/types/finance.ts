export type FinancePeriod = "ALL" | "WEEK" | "MONTH" | "YEAR";

export type TopProvidersSortBy =
    | "providerEarnings"
    | "commissionAmount"
    | "grossAmount"
    | "totalOrders";

export interface FinancialSummary {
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

export interface CommissionLedgerItem {
    id: string;
    orderId: string;
    providerId?: string;
    orderNumber?: string;
    categoryName?: string;
    paymentMethod: string;
    grossAmount: number;
    commissionPercentage: number;
    commissionAmount: number;
    providerEarnings: number;
    currency: string;
    status: string;
    refundedAmount: number;
    partsAmount?: number;
    labourAmount?: number;
    partsCommissionPercentage?: number;
    labourCommissionPercentage?: number;
    partsCommissionAmount?: number;
    labourCommissionAmount?: number;
    createdAt: string;
}

export interface PaginatedCommissionLedgerResponse {
    items: CommissionLedgerItem[];
    total: number;
    page: number;
    totalPages: number;
}

export interface TopProviderItem {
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

export interface PaginatedTopProvidersResponse {
    items: TopProviderItem[];
    total: number;
    page: number;
    totalPages: number;
}

export interface FinanceApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
}

export interface GetCommissionLedgerParams {
    page?: number;
    limit?: number;
    categoryId?: string;
    providerId?: string;
    status?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
}

export interface GetTopProvidersParams {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: TopProvidersSortBy;
    startDate?: string;
    endDate?: string;
}
