import { api } from "../../../../services/axios";

export type DashboardRange = 'day' | 'week' | 'month';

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

export interface ProviderDashboardResponse {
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

export type ServicePerformanceTag = 'TOP PERFORMER' | 'ACTIVE' | 'DRAFT' | 'BLOCKED';

export interface ProviderServiceAnalyticsItem {
    serviceId: string;
    name: string;
    categoryName: string;
    status: 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
    isAvailable: boolean;
    views: number;
    directRequestsCount: number;
    conversionRate: number;
    mtdNetEarnings: number;
    performanceTag: ServicePerformanceTag;
}

export interface ProviderCatalogAnalyticsResponse {
    totalServices: number;
    activeServices: number;
    inactiveServices: number;
    blockedServices: number;
    profileViews: number;
    totalServiceViews: number;
    totalDirectRequests: number;
    overallConversionRate: number;
    services: ProviderServiceAnalyticsItem[];
}

export interface ProviderServiceItem {
    id?: string;
    _id?: string;
    name: string;
    description?: string;
    media?: string[];
    startingPrice: number;
    pricingType?: string;
    status: 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
    blockReason?: string | null;
    categoryName?: string;
    views?: number;
}

export interface ProviderServicesListResponse {
    items: ProviderServiceItem[];
    totalPages: number;
    totalCount?: number;
    currentPage?: number;
}

export const providerServiceApi = {
    getDashboard: async (range: DashboardRange = 'week') => {
        const response = await api.get<{
            success: boolean;
            message: string;
            data: ProviderDashboardResponse;
        }>('/provider/dashboard', { params: { range } });
        return response.data;
    },
    createService: async (data: Record<string, unknown>) => {
        const response = await api.post('/provider-service', data);
        return response.data;
    },
    getActiveCategories: async () => {
        const response = await api.get('/category/active/dropdown');
        return response.data;
    },
    getProviderServices: async (params: {
        page: number;
        limit: number;
        providerId: string;
        status?: string;
        search?: string;
    }) => {
        const response = await api.get<{
            success: boolean;
            message: string;
            data: ProviderServicesListResponse;
        }>('/provider-service', { params });
        return response.data;
    },
    getCatalogAnalytics: async (providerId?: string) => {
        const response = await api.get<{
            success: boolean;
            message: string;
            data: ProviderCatalogAnalyticsResponse;
        }>('/provider-service/analytics', {
            params: providerId ? { providerId } : undefined,
        });
        return response.data;
    },
    getProviderServiceById: async (id: string) => {
        const response = await api.get(`/provider-service/${id}`);
        return response.data;
    },
    updateProviderService: async (id: string, data: Record<string, unknown>) => {
        const response = await api.put(`/provider-service/${id}`, data);
        return response.data;
    },
    getServiceRequests: async (params: { lat: number, lng: number, radius: number, categoryId: string }) => {
        const response = await api.get(`/service-requests/nearby`, { params })
        return response.data
    },
    getServiceRequestById: async (id: string) => {
        const response = await api.get(`/service-requests/${id}`)
        return response.data
    }
}
