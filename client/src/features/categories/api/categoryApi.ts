import { api } from "@/services/axios";

export interface FetchPopularServicesParams {
    limit?: number;
    categoryId?: string;
    lat?: number | null;
    lng?: number | null;
    radius?: number;
}

export const categoryApi = {
    fetchProvider: (params: Record<string, unknown>) =>
        api.get('/provider', { params }),
    fetchProviderProfile: (id: string, params?: { lat?: number; lng?: number }) =>
        api.get(`/provider/${id}`, { params }),
    fetchCategories: () =>
        api.get('/category/active/dropdown'),
    fetchPublicCategories: () =>
        api.get('/category/public'),
    fetchPopularServices: (params?: FetchPopularServicesParams) =>
        api.get('/provider-service/public/popular', { params }),
};
