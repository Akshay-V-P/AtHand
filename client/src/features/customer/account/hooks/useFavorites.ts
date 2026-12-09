import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { isAxiosError } from "axios";
import { useAppSelector } from "@/hooks/storeHook";
import { accountServices } from "../services/accountServices";
import type { FavoriteProviderSummary } from "../dtos/FavoriteDTO";

export const favoriteQueryKeys = {
    all: ["customer", "favorites"] as const,
    ids: (userId?: string) => ["customer", "favorites", "ids", userId ?? "guest"] as const,
    list: (userId?: string) => ["customer", "favorites", "list", userId ?? "guest"] as const,
};

export const useFavoriteIds = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user, isAuthenticated } = useAppSelector((state) => state.auth);
    const idsKey = favoriteQueryKeys.ids(user?.id);
    const listKey = favoriteQueryKeys.list(user?.id);

    const idsQuery = useQuery({
        queryKey: idsKey,
        queryFn: accountServices.getFavoriteIds,
        enabled: Boolean(isAuthenticated && user?.id),
        staleTime: 60 * 1000,
    });

    const toggleMutation = useMutation({
        mutationFn: (providerId: string) => accountServices.toggleFavorite(providerId),
        onMutate: async (providerId: string) => {
            await queryClient.cancelQueries({ queryKey: idsKey });
            await queryClient.cancelQueries({ queryKey: listKey });

            const previousIds = queryClient.getQueryData<string[]>(idsKey);
            const previousList = queryClient.getQueryData<FavoriteProviderSummary[]>(listKey);

            queryClient.setQueryData<string[]>(idsKey, (current = []) => {
                if (current.includes(providerId)) {
                    return current.filter((id) => id !== providerId);
                }
                return [providerId, ...current];
            });

            if (previousList?.some((p) => p.id === providerId)) {
                queryClient.setQueryData<FavoriteProviderSummary[]>(listKey, (current = []) =>
                    current.filter((p) => p.id !== providerId)
                );
            }

            return { previousIds, previousList };
        },
        onSuccess: (data) => {
            toast.success(
                data.isFavorite ? "Added to favorites" : "Removed from favorites"
            );
            void queryClient.invalidateQueries({ queryKey: listKey });
            void queryClient.invalidateQueries({ queryKey: idsKey });
        },
        onError: (err, _providerId, context) => {
            if (context?.previousIds) {
                queryClient.setQueryData(idsKey, context.previousIds);
            }
            if (context?.previousList) {
                queryClient.setQueryData(listKey, context.previousList);
            }
            const msg = isAxiosError<{ message?: string }>(err)
                ? err.response?.data?.message || "Failed to update favorites"
                : "Failed to update favorites";
            toast.error(msg);
        },
    });

    const favoriteIds = useMemo(() => idsQuery.data ?? [], [idsQuery.data]);
    const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

    const isFavorite = (providerId?: string): boolean =>
        Boolean(providerId && favoriteIdSet.has(providerId));

    const toggleFavorite = (providerId: string) => {
        if (!isAuthenticated || !user?.id) {
            toast.error("Please log in to save favorite providers");
            navigate("/login");
            return;
        }
        toggleMutation.mutate(providerId);
    };

    return {
        favoriteIds,
        isFavorite,
        toggleFavorite,
        isToggling: toggleMutation.isPending,
        isLoadingIds: idsQuery.isLoading,
    };
};

export const useFavoriteProviders = () => {
    const { user, isAuthenticated } = useAppSelector((state) => state.auth);
    const listKey = favoriteQueryKeys.list(user?.id);

    return useQuery({
        queryKey: listKey,
        queryFn: accountServices.getFavoriteProviders,
        enabled: Boolean(isAuthenticated && user?.id),
        staleTime: 30 * 1000,
    });
};
