import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Filters, {
    type CategoryFilterState,
    type FilterCategoryOption,
} from "../components/Filter";
import ProviderCard from "../components/ProviderCard";
import { useGeolocation } from "@/hooks/useGeolocation";
import {
    categoryServices,
    type FetchProvidersParams,
    type NearbyProviderItem,
} from "../services/categoryServices";
import {
    formatReverseGeocodedLabel,
    reverseGeocode,
} from "@/shared/services/locationService";
import { useFavoriteIds } from "@/features/customer/account/hooks/useFavorites";

type LocationSourceState =
    | { mode: "auto" }
    | { mode: "custom"; label: string; lat: number; lng: number }
    | { mode: "cleared" };

const PAGE_LIMIT = 9;

export default function CategoryPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const searchParam = searchParams.get("search") || "";
    const categoryIdParam = searchParams.get("categoryId") || "";

    const [page, setPage] = useState(1);
    const [distance, setDistance] = useState("15");
    const [urgency, setUrgency] = useState("Flexible");
    const [sortBy, setSortBy] = useState("Popularity");
    const [locationDraft, setLocationDraft] = useState<string | null>(null);
    const [locationSource, setLocationSource] = useState<LocationSourceState>({
        mode: "auto",
    });
    const [isLocatingManual, setIsLocatingManual] = useState(false);

    const locationCoords = useGeolocation();
    const { isFavorite, toggleFavorite } = useFavoriteIds();

    const categoriesQuery = useQuery<FilterCategoryOption[]>({
        queryKey: ["public", "categories-dropdown"],
        queryFn: async () => {
            const response = await categoryServices.fetchCategories();
            return response.data || [];
        },
        staleTime: 5 * 60 * 1000,
    });

    const hasAutoCoords =
        locationCoords.latitude !== null && locationCoords.longitude !== null;

    const reverseGeoQuery = useQuery({
        queryKey: [
            "reverse-geocode",
            locationCoords.latitude,
            locationCoords.longitude,
        ],
        queryFn: async () => {
            const geoResult = await reverseGeocode(
                locationCoords.latitude!,
                locationCoords.longitude!
            );
            return formatReverseGeocodedLabel(geoResult);
        },
        enabled: locationSource.mode === "auto" && hasAutoCoords,
        staleTime: Infinity,
        retry: 1,
    });

    const activeCoords = useMemo<{ lat: number; lng: number } | null>(() => {
        if (locationSource.mode === "custom") {
            return { lat: locationSource.lat, lng: locationSource.lng };
        }
        if (locationSource.mode === "auto" && hasAutoCoords) {
            return {
                lat: locationCoords.latitude!,
                lng: locationCoords.longitude!,
            };
        }
        return null;
    }, [
        locationSource,
        hasAutoCoords,
        locationCoords.latitude,
        locationCoords.longitude,
    ]);

    const resolvedLocationLabel = useMemo(() => {
        if (locationDraft !== null) return locationDraft;
        if (locationSource.mode === "custom") return locationSource.label;
        if (locationSource.mode === "cleared") return "";
        if (!hasAutoCoords) return "";
        if (reverseGeoQuery.isLoading) return "";
        return reverseGeoQuery.data || "Current Location";
    }, [
        locationDraft,
        locationSource,
        hasAutoCoords,
        reverseGeoQuery.isLoading,
        reverseGeoQuery.data,
    ]);

    const activeFilters: CategoryFilterState = {
        location: resolvedLocationLabel,
        distance,
        category: categoryIdParam,
        urgency,
        sortBy,
        search: searchParam,
    };

    const queryParams = useMemo<FetchProvidersParams>(() => {
        let sortField: string | undefined;
        let sortOrder: "asc" | "desc" | undefined = "desc";

        if (sortBy === "Rating") {
            sortField = "averageRating";
            sortOrder = "desc";
        } else if (sortBy === "PriceLowHigh") {
            sortField = "startingPrice";
            sortOrder = "asc";
        }

        const params: FetchProvidersParams = {
            page,
            limit: PAGE_LIMIT,
            sort: sortField,
            sortOrder,
            urgency,
        };

        if (activeCoords) {
            params.lat = activeCoords.lat;
            params.lng = activeCoords.lng;
            params.radius = parseInt(distance, 10) || 15;
        }

        if (categoryIdParam) {
            params.categoryId = categoryIdParam;
        }

        if (searchParam) {
            params.search = searchParam;
        }

        return params;
    }, [
        page,
        sortBy,
        urgency,
        activeCoords,
        distance,
        categoryIdParam,
        searchParam,
    ]);

    const providersQuery = useQuery({
        queryKey: ["public", "nearby-services", queryParams],
        queryFn: () => categoryServices.fetchServicesApi(queryParams),
        enabled:
            locationSource.mode !== "auto" || !locationCoords.isLoading,
        placeholderData: keepPreviousData,
    });

    const providers: NearbyProviderItem[] = providersQuery.data?.data?.items || [];
    const totalPages: number = providersQuery.data?.data?.totalPages || 1;
    const isLoading =
        (locationSource.mode === "auto" && locationCoords.isLoading) ||
        providersQuery.isLoading;

    const handleFilterChange = (
        filterKey: keyof CategoryFilterState,
        value: string
    ) => {
        if (filterKey === "location") {
            setLocationDraft(value);
            if (!value.trim()) {
                setLocationSource({ mode: "cleared" });
                setPage(1);
            }
            return;
        }

        if (filterKey === "distance") {
            setDistance(value);
        } else if (filterKey === "urgency") {
            setUrgency(value);
        } else if (filterKey === "sortBy") {
            setSortBy(value);
        } else if (filterKey === "category") {
            const next = new URLSearchParams(searchParams);
            if (value) {
                next.set("categoryId", value);
            } else {
                next.delete("categoryId");
            }
            setSearchParams(next, { replace: true });
        }

        setPage(1);
    };

    const handleLocationSelect = (selection: {
        label: string;
        lat: number;
        lng: number;
    }) => {
        setLocationDraft(null);
        setLocationSource({
            mode: "custom",
            label: selection.label,
            lat: selection.lat,
            lng: selection.lng,
        });
        setPage(1);
    };

    const handleClearLocation = () => {
        setLocationDraft(null);
        setLocationSource({ mode: "cleared" });
        setPage(1);
    };

    const handleUseCurrentLocation = () => {
        setLocationDraft(null);

        if (hasAutoCoords) {
            setLocationSource({ mode: "auto" });
            setPage(1);
            return;
        }

        if (!navigator.geolocation) {
            toast.error("Geolocation is not supported by your browser");
            return;
        }

        setIsLocatingManual(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                try {
                    const geoResult = await reverseGeocode(lat, lng);
                    const label = formatReverseGeocodedLabel(geoResult);
                    setLocationSource({ mode: "custom", label, lat, lng });
                } catch {
                    setLocationSource({
                        mode: "custom",
                        label: "Current Location",
                        lat,
                        lng,
                    });
                } finally {
                    setIsLocatingManual(false);
                    setPage(1);
                }
            },
            (err) => {
                setIsLocatingManual(false);
                toast.error(
                    err.message ||
                        "Could not access current location. Please search your city instead."
                );
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= totalPages) {
            setPage(newPage);
        }
    };

    return (
        <div className="min-h-screen bg-white font-sans text-gray-900 pb-4">
            <main className="max-w-[1440px] mx-auto">
                <Filters
                    filters={activeFilters}
                    onFilterChange={handleFilterChange}
                    onLocationSelect={handleLocationSelect}
                    onClearLocation={handleClearLocation}
                    onUseCurrentLocation={handleUseCurrentLocation}
                    hasLocationCoords={activeCoords !== null}
                    isResolvingLocation={
                        isLocatingManual ||
                        (locationSource.mode === "auto" &&
                            (locationCoords.isLoading || reverseGeoQuery.isLoading))
                    }
                    categories={categoriesQuery.data || []}
                />

                {/* Provider Grid */}
                <div className="px-8 mt-10">
                    {isLoading ? (
                        <div className="flex justify-center items-center h-40 text-gray-500">
                            Loading providers...
                        </div>
                    ) : providers.length === 0 ? (
                        <div className="flex justify-center flex-col items-center h-40 text-gray-500 text-center">
                            <p className="text-xl font-semibold mb-2">No providers found</p>
                            <p>Try adjusting your location, distance, urgency, or category filters.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {providers.map((provider) => (
                                <ProviderCard
                                    key={provider.id}
                                    id={provider.id}
                                    providerName={provider.providerName}
                                    distance={
                                        typeof provider.distanceKm === "number"
                                            ? provider.distanceKm.toFixed(1)
                                            : ""
                                    }
                                    location={provider.providerLocation || ""}
                                    startingPrice={provider.startingPrice?.toString() || "0"}
                                    rating={
                                        provider.providerRating
                                            ? provider.providerRating.toFixed(1)
                                            : "0.0"
                                    }
                                    totalReviews={provider.providerTotalReviews}
                                    serviceNames={provider.serviceNames || []}
                                    isFavorite={isFavorite(provider.id)}
                                    onToggleFavorite={toggleFavorite}
                                />
                            ))}
                        </div>
                    )}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex justify-center items-center gap-4 mt-16 mb-8">
                        <button
                            type="button"
                            onClick={() => handlePageChange(page - 1)}
                            disabled={page === 1}
                            className="bg-[#2A2A2A] text-white p-2.5 rounded-full hover:bg-black transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>

                        <div className="flex items-center gap-3">
                            {[...Array(totalPages)].map((_, idx) => {
                                const pageNum = idx + 1;
                                return (
                                    <button
                                        type="button"
                                        key={pageNum}
                                        onClick={() => handlePageChange(pageNum)}
                                        className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-colors cursor-pointer ${
                                            pageNum === page
                                                ? "border-2 border-gray-200 text-gray-900"
                                                : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                                        }`}
                                    >
                                        {pageNum}
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={() => handlePageChange(page + 1)}
                            disabled={page === totalPages}
                            className="bg-[#2A2A2A] text-white p-2.5 rounded-full hover:bg-black transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    </div>
                )}
            </main>
        </div>
    );
}
