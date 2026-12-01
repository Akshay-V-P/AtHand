export type AdminDashboardPeriod = "ALL" | "WEEK" | "MONTH" | "YEAR";
export type RevenueChartGranularity = "monthly" | "weekly";

export interface GetAdminDashboardQueryInput {
    period?: unknown;
    granularity?: unknown;
    startDate?: unknown;
    endDate?: unknown;
}

export interface AdminDashboardRevenuePoint {
    label: string;
    fullLabel: string;
    grossRevenue: number;
    commissionRevenue: number;
    ordersCount: number;
}

export interface AdminCategoryShareItem {
    categoryId: string;
    name: string;
    serviceCount: number;
    percentage: number;
    color: string;
}

export type AdminRecentActivityEntity = "Provider" | "Transaction" | "Order";

export interface AdminRecentActivityItem {
    id: string;
    actionDetails: string;
    entity: AdminRecentActivityEntity;
    location: string;
    timestamp: string;
    status: string;
    statusType: string;
    targetRoute: string;
}

export interface AdminDashboardDTO {
    period: AdminDashboardPeriod;
    granularity: RevenueChartGranularity;
    kpis: {
        totalGrossRevenue: number;
        totalCommissionRevenue: number;
        revenueTrendPercent: number | null;
        settledOrdersCount: number;
        activeProvidersCount: number;
        totalProvidersCount: number;
        topProviderLocation: string;
        activeUsersCount: number;
        totalUsersCount: number;
        verifiedUsersCount: number;
        pendingApprovalsCount: number;
    };
    revenueSeries: AdminDashboardRevenuePoint[];
    categoriesBreakdown: {
        totalActiveCategories: number;
        totalCategorizedServices: number;
        items: AdminCategoryShareItem[];
    };
    recentActivity: AdminRecentActivityItem[];
}
