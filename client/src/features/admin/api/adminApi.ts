import { api } from "../../../services/axios";
import type { CreateCategoryDTO } from "../../../shared/dtos/CreateCategoryDTO";
import type { GetCategoriesDTO } from "../../../shared/dtos/GetCategoryDTO";
import type { PaginatedResponse } from "../../../shared/dtos/PaginatedResponse";
import type { Category } from "../../../shared/entities/Category";
import type { LogoutDTO } from "@/features/auth/dtos/LogoutDTO";
import type { ProviderStatus } from "@/shared/enums/ProviderStatus";
import type { EditCategoryFormData } from "../validation/EditCategorySchema";
import type { IProviderUpdateData } from "../../provider/applyAsProvider/dtos/UpdateProviderDTO";
import type {
    IAdminUpdateProviderServicePayload,
    IGetProviderServicesParams,
} from "../types/providerService";
import type {
    AdminDashboardData,
    GetAdminDashboardParams,
} from "../types/dashboard";
import type {
    ProviderMetricsPeriod,
    ProviderPerformanceMetricsApiResponse,
} from "../types/providerMetrics";
import type {
    AdminFinanceReportData,
    FinanceApiResponse,
    FinancialSummary,
    GetCommissionLedgerParams,
    GetFinanceReportParams,
    GetTopProvidersParams,
    PaginatedCommissionLedgerResponse,
    PaginatedTopProvidersResponse,
} from "../types/finance";

export const adminApi = {
    getProviders: (query: string) =>
        api.get(`/admin/get-providers?${query}`),
    getProvider: (id: string) =>
        api.get(`/admin/provider/${id}`),
    updateProvider: (id: string, data: IProviderUpdateData) =>
        api.patch(`/admin/provider/${id}`, data),
    getProviderServices: (providerId: string, params: IGetProviderServicesParams) =>
        api.get(`/admin/provider/${providerId}/services`, { params }),
    getProviderMetrics: (providerId: string, period: ProviderMetricsPeriod) =>
        api.get<ProviderPerformanceMetricsApiResponse>(`/admin/provider/${providerId}/metrics`, {
            params: { period },
        }),
    updateProviderService: (serviceId: string, data: IAdminUpdateProviderServicePayload) =>
        api.patch(`/admin/provider-service/${serviceId}`, data),
    blockProviderService: (serviceId: string, reason: string) =>
        api.patch(`/admin/provider-service/${serviceId}/block`, { reason }),
    unblockProviderService: (serviceId: string) =>
        api.patch(`/admin/provider-service/${serviceId}/unblock`),
    logout: (data: LogoutDTO) =>
        api.post("/auth/logout", data),
    getDocuments: (id: string) =>
        api.get(`/admin/document?id=${id}`),
    getDocumentDisplayUrl: (key: string) =>
        api.post("/provider-application/get-display-url", { key }),
    updateDocument: (id: string, data: { documentKey?: string; verificationStatus: string; remarks?: string; documentType?: string }) =>
        api.patch(`/admin/document/${id}`, data),
    updateProviderStatus: (id: string, data: { status: ProviderStatus }) =>
        api.patch(`/admin/provider/${id}/status`, data),
    getAllCategories: (query: GetCategoriesDTO) =>
        api.get<{ success: boolean; message: string; data: PaginatedResponse<Category> }>("/admin/category", {
            params: query
        }),
    createCategory: (data: CreateCategoryDTO) =>
        api.put("/admin/category", data),
    updateCategory: (categoryId: string, data: EditCategoryFormData) =>
        api.patch(`/admin/category/${categoryId}`, data),
    blockCategory: (categoryId: string) =>
        api.patch(`/admin/category/${categoryId}/block`),

    unblockCategory: (categoryId: string) =>
        api.patch(`/admin/category/${categoryId}/unblock`),

    getAllUsers: (page: number, limit: number, search?: string, status?: string, isVerified?: string, sort?: string, sortOrder?: string) =>
        api.get(`/admin/users`, { params: { page, limit, search, status, isVerified, sort, sortOrder } }),
    updateUser: (id: string, data: { name: string; phone?: string }) =>
        api.patch(`/admin/user/${id}`, data),
    blockUser: (id: string) =>
        api.patch(`/admin/user/${id}/block`),
    unblockUser: (id: string) =>
        api.patch(`/admin/user/${id}/unblock`),

    getFinancialSummary: (params?: { startDate?: string; endDate?: string }) =>
        api.get<FinanceApiResponse<FinancialSummary>>("/payment/admin/finances/summary", { params }),

    getCommissionLedger: (params?: GetCommissionLedgerParams) =>
        api.get<FinanceApiResponse<PaginatedCommissionLedgerResponse>>("/payment/admin/finances/ledger", { params }),

    getTopProviders: (params?: GetTopProvidersParams) =>
        api.get<FinanceApiResponse<PaginatedTopProvidersResponse>>("/payment/admin/finances/top-providers", { params }),

    getFinanceReport: (params?: GetFinanceReportParams) =>
        api.get<FinanceApiResponse<AdminFinanceReportData>>("/payment/admin/finances/report", { params }),

    getDashboard: (params?: GetAdminDashboardParams) =>
        api.get<FinanceApiResponse<AdminDashboardData>>("/admin/dashboard", { params }),
}
