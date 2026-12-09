export type ProviderMetricsPeriod = "7d" | "30d" | "90d";

export interface ProviderMetricsTrendPoint {
    label: string;
    fullLabel: string;
    earnings: number;
    grossVolume: number;
    completedOrders: number;
    totalOrders: number;
}

export interface ProviderRatingBreakdownItem {
    stars: number;
    count: number;
    percentage: number;
}

export interface ProviderPerformanceMetricsData {
    providerId: string;
    providerUserId: string;
    businessName: string;
    period: ProviderMetricsPeriod;
    range: {
        startDate: string;
        endDate: string;
    };
    earnings: {
        totalEarnings: number;
        grossVolume: number;
        commissionPaid: number;
        refundedAmount: number;
        previousPeriodEarnings: number;
        trendPercent: number | null;
    };
    completion: {
        completionRate: number | null;
        previousCompletionRate: number | null;
        trendDeltaPercent: number | null;
        totalOrders: number;
        completedOrders: number;
        activeOrders: number;
        cancelledOrders: number;
    };
    rating: {
        periodAverageRating: number | null;
        periodReviewCount: number;
        overallAverageRating: number;
        overallTotalReviews: number;
        ratingBreakdown: ProviderRatingBreakdownItem[];
    };
    responseTime: {
        avgResponseMinutes: number | null;
        previousAvgResponseMinutes: number | null;
        deltaMinutes: number | null;
        sampleCount: number;
        configuredBaseline: string;
    };
    trend: ProviderMetricsTrendPoint[];
}

export interface ProviderPerformanceMetricsApiResponse {
    success: boolean;
    message: string;
    data: ProviderPerformanceMetricsData;
}
