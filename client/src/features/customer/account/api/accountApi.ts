import { api } from "../../../../services/axios";
import type { LogoutDTO } from "@/features/auth/dtos/LogoutDTO";
import type { CreateAddressDTO, UpdateAddressDTO } from "../dtos/AddressDTO";
import type {
    FavoriteProviderSummary,
    ToggleFavoriteResponseData,
} from "../dtos/FavoriteDTO";

export const accountApi = {
    logout: (data: LogoutDTO) =>
        api.post("/auth/logout", data),

    updateProfile: (data: { name?: string; phone?: string; profilePhotoUrl?: string }) =>
        api.patch("/auth/update-profile", data),

    // Address endpoints
    addAddress: (data: CreateAddressDTO) => api.post("/address", data),
    getAddresses: () => api.get("/address"),
    updateAddress: (data: UpdateAddressDTO) => api.put(`/address/${data.id}`, data),
    deleteAddress: (id: string) => api.delete(`/address/${id}`),

    // Favorite provider endpoints
    getFavoriteProviders: () =>
        api.get<{ success: boolean; message: string; data: FavoriteProviderSummary[] }>("/favorites"),
    getFavoriteIds: () =>
        api.get<{ success: boolean; message: string; data: string[] }>("/favorites/ids"),
    toggleFavorite: (providerId: string) =>
        api.post<{ success: boolean; message: string; data: ToggleFavoriteResponseData }>(
            `/favorites/${providerId}/toggle`
        ),
};
