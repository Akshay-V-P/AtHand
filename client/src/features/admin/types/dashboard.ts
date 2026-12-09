import type { FinancePeriod } from "./finance";

export type RevenueChartGranularity = "monthly" | "weekly";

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

export interface AdminRecentActivityItem {
    id: string;
    actionDetails: string;
    entity: "Provider" | "Transaction" | "Order";
    location: string;
    timestamp: string;
    status: string;
    statusType: string;
    targetRoute: string;
}

export interface AdminDashboardData {
    period: FinancePeriod;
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

export interface GetAdminDashboardParams {
    period?: FinancePeriod;
    granularity?: RevenueChartGranularity;
    startDate?: string;
    endDate?: string;
}
