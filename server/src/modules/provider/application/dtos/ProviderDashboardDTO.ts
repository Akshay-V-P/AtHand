export type DashboardRange = "day" | "week" | "month";

export interface DashboardEarningsPoint {
    label: string;
    fullLabel: string;
    earnings: number;
    grossAmount: number;
    ordersCount: number;
}

export interface DashboardStatusSlice {
    key: string;
    label: string;
    count: number;
    color: string;
}

export interface DashboardActiveOrderItem {
    id: string;
    orderNumber: string;
    title: string;
    customerName: string;
    status: string;
    statusLabel: string;
    progress: number;
    amount: number;
    serviceMode: string;
    updatedAt: string;
}

export interface DashboardUpcomingAppointment {
    id: string;
    orderNumber: string;
    title: string;
    customerName: string;
    scheduledDate: string;
    timeSlot: string;
    serviceMode: string;
    status: string;
}

export interface DashboardRecentFeedbackItem {
    orderId: string;
    customerName: string;
    rating: number;
    comment: string;
    serviceTitle: string;
    reviewedAt: string;
    hasReply: boolean;
}

export interface ProviderDashboardDTO {
    range: DashboardRange;
    provider: {
        id: string;
        businessName: string;
        contactPerson: string;
        status: string;
    };
    kpis: {
        periodEarnings: number;
        previousPeriodEarnings: number;
        earningsGrowthPercent: number | null;
        walletBalance: number;
        activeOrdersCount: number;
        awaitingApprovalCount: number;
        awaitingPaymentCount: number;
        completedOrdersCount: number;
        totalOrdersCount: number;
        pendingRequestsCount: number;
        quoteAcceptanceRate: number;
        totalQuotesCount: number;
        averageRating: number;
        totalReviews: number;
        todayAppointmentsCount: number;
    };
    earningsSeries: DashboardEarningsPoint[];
    statusBreakdown: DashboardStatusSlice[];
    activeRepairs: DashboardActiveOrderItem[];
    upcomingAppointments: DashboardUpcomingAppointment[];
    recentFeedback: DashboardRecentFeedbackItem[];
}
