import { PricingType } from "../../domain/enums/PricingType";
import { ProviderServiceStatus } from "../../domain/enums/ProviderServiceStatus";

export interface CreateProviderServiceDTO {
    providerId: string;
    categoryId: string;
    name: string;
    description?: string;
    media?: string[];
    onSite?: boolean;
    acceptUrgent?: boolean;
    instantBooking?: boolean;
    serviceRadius?: number;
    startingPrice: number;
    pricingType: PricingType;
    isAvailable?: boolean;
}

export interface UpdateProviderServiceDTO {
    id: string;
    categoryId?: string;
    name?: string;
    description?: string;
    media?: string[];
    onSite?: boolean;
    acceptUrgent?: boolean;
    instantBooking?: boolean;
    serviceRadius?: number;
    startingPrice?: number;
    pricingType?: PricingType;
    isAvailable?: boolean;
    status?: ProviderServiceStatus;
}

export interface GetProviderServicesDTO {
    page: number;
    limit: number;
    search?: string;
    categoryId?: string;
    providerId?: string;
    status?: string;
}

export interface ProviderServiceStats {
    totalServices: number;
    activeServices: number;
    inactiveServices: number;
    blockedServices: number;
    averagePrice: number;
    maxServiceRadius: number;
    onSiteCount: number;
    instantBookingCount: number;
}

export interface NearbyServicesFilter {
    page: number;
    limit: number;
    lat?: number | null;
    lng?: number | null;
    radiusKm?: number;
    categoryId?: string;
    urgency?: string;
    sortField?: string;
    sortOrder?: 'asc' | 'desc';
    search?: string;
    minRating?: number;
}

export interface PopularServicesFilter {
    limit?: number;
    categoryId?: string;
    lat?: number | null;
    lng?: number | null;
    radiusKm?: number;
}

export interface PopularServiceDto {
    id: string;
    name: string;
    description: string;
    media: string[];
    startingPrice: number;
    pricingType: PricingType;
    categoryId: string;
    categoryName: string;
    providerId: string;
    providerName: string;
    providerRating: number;
    providerTotalReviews: number;
    providerCompletedJobs: number;
    providerLocation: string;
    distanceKm?: number;
}

export type ServicePerformanceTag = "TOP PERFORMER" | "ACTIVE" | "DRAFT" | "BLOCKED";

export interface ProviderServiceAnalyticsItem {
    serviceId: string;
    name: string;
    categoryName: string;
    status: ProviderServiceStatus;
    isAvailable: boolean;
    views: number;
    directRequestsCount: number;
    conversionRate: number;
    mtdNetEarnings: number;
    performanceTag: ServicePerformanceTag;
}

export interface ProviderCatalogAnalyticsDTO {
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
