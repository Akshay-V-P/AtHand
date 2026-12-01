import { Link } from "react-router-dom";
import {
    BadgeCheck,
    Briefcase,
    Heart,
    MapPin,
    Star,
    ArrowRight,
} from "lucide-react";
import {
    useFavoriteIds,
    useFavoriteProviders,
} from "../hooks/useFavorites";
import type { FavoriteProviderSummary } from "../dtos/FavoriteDTO";

const getInitials = (name?: string): string => {
    if (!name) return "PR";
    return name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");
};

const formatLocation = (location?: FavoriteProviderSummary["location"]): string => {
    if (!location) return "Local Service Area";
    const parts = [location.city, location.district || location.state].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : "Local Service Area";
};

export default function FavoritesPage() {
    const { data: favorites = [], isLoading, isError, refetch } = useFavoriteProviders();
    const { toggleFavorite, isToggling } = useFavoriteIds();

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
                        Favorite Providers
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Quickly revisit and book the technicians you trust most.
                    </p>
                </div>

                {favorites.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 text-xs font-semibold border border-rose-100">
                        <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                        {favorites.length} {favorites.length === 1 ? "Saved Provider" : "Saved Providers"}
                    </span>
                )}
            </div>

            {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {Array.from({ length: 4 }).map((_, idx) => (
                        <div
                            key={idx}
                            className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse space-y-4"
                        >
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 rounded-full bg-gray-200 shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-4 bg-gray-200 rounded w-1/2" />
                                    <div className="h-3 bg-gray-100 rounded w-1/3" />
                                </div>
                            </div>
                            <div className="h-3 bg-gray-100 rounded w-3/4" />
                            <div className="h-9 bg-gray-100 rounded-xl w-full" />
                        </div>
                    ))}
                </div>
            ) : isError ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
                    <p className="text-sm text-gray-600 mb-3">
                        Failed to load your favorite providers.
                    </p>
                    <button
                        type="button"
                        onClick={() => void refetch()}
                        className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-black cursor-pointer"
                    >
                        Retry
                    </button>
                </div>
            ) : favorites.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center shadow-xs">
                    <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-4">
                        <Heart className="w-7 h-7" />
                    </div>
                    <h2 className="text-lg font-bold text-gray-900">
                        No favorite providers yet
                    </h2>
                    <p className="text-gray-500 text-sm max-w-sm mx-auto mt-1.5">
                        Tap the heart icon on any provider card or profile page to save them here for quick booking.
                    </p>
                    <Link
                        to="/services"
                        className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-black transition-colors"
                    >
                        Explore Providers
                        <ArrowRight className="w-4 h-4" />
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {favorites.map((provider) => {
                        const hasReviews = provider.totalReviews > 0;
                        return (
                            <div
                                key={provider.id}
                                className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3.5 min-w-0">
                                            <div className="relative w-14 h-14 shrink-0">
                                                {provider.profilePhotoUrl ? (
                                                    <img
                                                        src={provider.profilePhotoUrl}
                                                        alt={provider.businessName}
                                                        className="w-full h-full rounded-full object-cover border border-gray-200"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full rounded-full bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center text-base font-bold">
                                                        {getInitials(provider.businessName)}
                                                    </div>
                                                )}
                                                <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center ring-2 ring-white">
                                                    <BadgeCheck className="w-3.5 h-3.5" />
                                                </span>
                                            </div>

                                            <div className="min-w-0">
                                                <Link
                                                    to={`/providers/${provider.id}`}
                                                    className="font-bold text-gray-900 text-base hover:text-indigo-600 transition-colors line-clamp-1"
                                                >
                                                    {provider.businessName}
                                                </Link>
                                                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                                    <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[11px] font-semibold">
                                                        {provider.categoryName}
                                                    </span>
                                                    <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
                                                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                                        {hasReviews
                                                            ? `${provider.averageRating.toFixed(1)} (${provider.totalReviews})`
                                                            : "New"}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            disabled={isToggling}
                                            onClick={() => toggleFavorite(provider.id)}
                                            aria-label={`Remove ${provider.businessName} from favorites`}
                                            title="Remove from favorites"
                                            className="p-2 rounded-full bg-rose-50 text-rose-500 hover:bg-rose-100 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                                        >
                                            <Heart className="w-4 h-4 fill-rose-500" />
                                        </button>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                                        <span className="flex items-center gap-1">
                                            <MapPin className="w-3.5 h-3.5 text-gray-400" />
                                            {formatLocation(provider.location)}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Briefcase className="w-3.5 h-3.5 text-gray-400" />
                                            {provider.completedJobs} jobs completed
                                        </span>
                                    </div>

                                    {provider.serviceNames.length > 0 && (
                                        <p className="text-xs text-gray-600 line-clamp-2">
                                            {provider.serviceNames.join(" • ")}
                                        </p>
                                    )}
                                </div>

                                <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                                    <div>
                                        <p className="text-[11px] text-gray-400 uppercase font-medium">
                                            Starting from
                                        </p>
                                        <p className="text-sm font-bold text-gray-900">
                                            {provider.startingPrice !== null
                                                ? `₹${provider.startingPrice.toLocaleString("en-IN")}`
                                                : "On Request"}
                                        </p>
                                    </div>

                                    <Link
                                        to={`/providers/${provider.id}`}
                                        className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold transition-colors"
                                    >
                                        View Profile
                                    </Link>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
