import { categoryApi, type FetchPopularServicesParams } from "../api/categoryApi";
import { api } from "@/services/axios";

export interface PublicCategoryItem {
    id: string;
    name: string;
    slug: string;
    description?: string;
    icon?: string;
    expertCount: number;
}

export interface PopularServiceItem {
    id: string;
    name: string;
    description: string;
    media: string[];
    startingPrice: number;
    pricingType: string;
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

export interface FetchProvidersParams {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    urgency?: string;
    minRating?: number;
    sort?: string;
    sortOrder?: 'asc' | 'desc';
    lat?: number | null;
    lng?: number | null;
    radius?: number;
}

export interface NearbyProviderItem {
    id: string;
    providerName: string;
    providerRating: number;
    providerTotalReviews: number;
    providerLocation?: string;
    distanceKm?: number;
    serviceNames: string[];
    startingPrice: number;
}

export interface ProviderAddressInfo {
    street?: string;
    city?: string;
    district?: string;
    state?: string;
    pincode?: string;
}

export interface ProviderLocationInfo {
    address?: ProviderAddressInfo;
    coordinates?: {
        type: 'Point';
        coordinates: [number, number];
    };
}

export interface PublicProviderInfo {
    id: string;
    userId: string;
    businessName: string;
    contactPerson: string;
    serviceCategory: string;
    categoryName: string;
    location: ProviderLocationInfo;
    serviceRadius: number;
    status: string;
    experience: number;
    averageRating: number;
    totalReviews: number;
    completedJobs: number;
    about?: string;
    availability?: {
        days: string[];
        startTime: string;
        endTime: string;
    };
    avgResponseTime?: string;
    profilePhotoUrl: string | null;
    offersOnsite?: boolean;
    travelFee?: number;
    defaultDiagnosticFee?: number;
}

export interface PublicProviderServiceItem {
    id: string;
    providerId: string;
    categoryId: string;
    categoryName?: string;
    name: string;
    description: string;
    media: string[];
    mediaUrls: string[];
    onSite: boolean;
    acceptUrgent: boolean;
    instantBooking: boolean;
    serviceRadius: number;
    startingPrice: number;
    pricingType: string;
    isAvailable: boolean;
}

export interface ProviderReviewItem {
    id: string;
    rating: number;
    comment: string;
    reviewedAt: string;
    customerName: string;
    customerPhotoUrl: string | null;
    serviceTitle?: string;
    reply?: {
        message: string;
        repliedAt: string;
        updatedAt?: string;
    };
}

export interface OtherProviderSummary {
    id: string;
    businessName: string;
    categoryId: string;
    categoryName: string;
    location: ProviderLocationInfo;
    averageRating: number;
    totalReviews: number;
    experience: number;
    status: string;
    profilePhotoUrl: string | null;
}

export interface PublicProviderProfileData {
    provider: PublicProviderInfo;
    services: PublicProviderServiceItem[];
    reviews: ProviderReviewItem[];
    otherProviders: OtherProviderSummary[];
}

export const categoryServices = {
    async fetchServicesApi(params: FetchProvidersParams) {
        // Pointing to the new provider-service endpoint
        const response = await api.get('/provider-service/public/nearby', { params });
        return response.data;
    },

    async fetchProviderProfile(id: string, params?: { lat?: number; lng?: number }) {
        const response = await categoryApi.fetchProviderProfile(id, params);
        return response.data as {
            success: boolean;
            message: string;
            data: PublicProviderProfileData;
        };
    },

    async fetchCategories() {
        const response = await categoryApi.fetchCategories();
        return response.data;
    },

    async fetchPublicCategories(): Promise<PublicCategoryItem[]> {
        const response = await categoryApi.fetchPublicCategories();
        return response.data?.data ?? [];
    },

    async fetchPopularServices(params?: FetchPopularServicesParams): Promise<PopularServiceItem[]> {
        const response = await categoryApi.fetchPopularServices(params);
        return response.data?.data ?? [];
    }
};
