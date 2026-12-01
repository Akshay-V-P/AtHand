import { useState, useEffect, useRef } from "react";
import {
    MapPin,
    ChevronDown,
    ArrowUpDown,
    List,
    Clock,
    Star,
    Smartphone,
    LocateFixed,
    Loader2,
    X,
} from "lucide-react";
import {
    searchLocations,
    type LocationSuggestion,
} from "@/shared/services/locationService";

export interface CategoryFilterState {
    location: string;
    distance: string;
    category: string;
    urgency: string;
    sortBy: string;
    search: string;
}

export interface FilterCategoryOption {
    id: string;
    name: string;
}

interface FiltersProps {
    filters: CategoryFilterState;
    onFilterChange: (filterKey: keyof CategoryFilterState, value: string) => void;
    onLocationSelect: (selection: { label: string; lat: number; lng: number }) => void;
    onClearLocation: () => void;
    onUseCurrentLocation: () => void;
    hasLocationCoords: boolean;
    isResolvingLocation?: boolean;
    categories?: FilterCategoryOption[];
}

export default function Filters({
    filters,
    onFilterChange,
    onLocationSelect,
    onClearLocation,
    onUseCurrentLocation,
    hasLocationCoords,
    isResolvingLocation = false,
    categories = [],
}: FiltersProps) {
    const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [isUserTypingLocation, setIsUserTypingLocation] = useState(false);
    const dropdownRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node)
            ) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (!isUserTypingLocation) return;

        const trimmed = filters.location.trim();
        if (trimmed.length < 2) {
            return;
        }

        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                setIsSearching(true);
                setSearchError(null);
                const results = await searchLocations(trimmed, controller.signal);
                setSuggestions(results);
                setIsDropdownOpen(true);
            } catch (err: unknown) {
                if ((err as { name?: string })?.name === "AbortError") return;
                setSearchError("Unable to search locations right now");
                setSuggestions([]);
                setIsDropdownOpen(true);
            } finally {
                setIsSearching(false);
            }
        }, 350);

        return () => {
            controller.abort();
            window.clearTimeout(timer);
        };
    }, [filters.location, isUserTypingLocation]);

    const handleLocationInputChange = (value: string) => {
        setIsUserTypingLocation(true);
        onFilterChange("location", value);
        if (value.trim().length < 2) {
            setSuggestions([]);
            setSearchError(null);
            setIsDropdownOpen(false);
        }
    };

    const handleSelectSuggestion = (item: LocationSuggestion) => {
        setIsUserTypingLocation(false);
        setIsDropdownOpen(false);
        setSuggestions([]);
        onLocationSelect({
            label: item.shortLabel || item.label,
            lat: item.lat,
            lng: item.lng,
        });
    };

    const handleClearClick = () => {
        setIsUserTypingLocation(false);
        setSuggestions([]);
        setSearchError(null);
        setIsDropdownOpen(false);
        onClearLocation();
    };

    const handleUseCurrentClick = () => {
        setIsUserTypingLocation(false);
        setIsDropdownOpen(false);
        onUseCurrentLocation();
    };

    return (
        <div className="mt-6 px-8">
            {/* Primary Filter Block */}
            <div className="bg-[#E6F4F1] rounded-3xl p-6 flex flex-col md:flex-row gap-4 w-full justify-between">
                {/* Location Search & GPS Autocomplete */}
                <div className="flex-1 relative" ref={dropdownRef}>
                    <label className="block text-sm font-bold text-gray-900 mb-2">
                        Location
                    </label>
                    <div className="relative flex items-center">
                        <MapPin className="w-4 h-4 absolute left-3.5 text-white/70 pointer-events-none" />
                        <input
                            type="text"
                            value={filters.location}
                            onChange={(e) => handleLocationInputChange(e.target.value)}
                            onFocus={() => {
                                if (suggestions.length > 0 || isUserTypingLocation) {
                                    setIsDropdownOpen(true);
                                }
                            }}
                            className="w-full bg-[#2A2A2A] text-white pl-10 pr-16 py-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-500 placeholder-gray-400"
                            placeholder={
                                isResolvingLocation
                                    ? "Detecting location..."
                                    : "Search city or area..."
                            }
                            aria-label="Search location"
                        />

                        <div className="absolute right-2.5 flex items-center gap-1">
                            {isSearching || isResolvingLocation ? (
                                <Loader2 className="w-4 h-4 text-gray-300 animate-spin" />
                            ) : (
                                filters.location && (
                                    <button
                                        type="button"
                                        onClick={handleClearClick}
                                        title="Clear location"
                                        aria-label="Clear location"
                                        className="p-1 rounded-full text-gray-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )
                            )}
                            <button
                                type="button"
                                onClick={handleUseCurrentClick}
                                title="Use current location"
                                aria-label="Use current location"
                                className="p-1.5 rounded-lg text-emerald-300 hover:text-emerald-200 hover:bg-white/10 transition-colors cursor-pointer"
                            >
                                <LocateFixed className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Autocomplete Suggestions Dropdown */}
                    {isDropdownOpen && (
                        <div className="absolute z-30 left-0 right-0 mt-2 bg-white rounded-2xl border border-gray-200 shadow-xl overflow-hidden">
                            <button
                                type="button"
                                onClick={handleUseCurrentClick}
                                className="w-full px-4 py-2.5 text-left text-xs font-semibold text-indigo-700 hover:bg-indigo-50 flex items-center gap-2 border-b border-gray-100 cursor-pointer"
                            >
                                <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                                Use my current GPS location
                            </button>

                            {searchError ? (
                                <div className="px-4 py-3 text-xs text-rose-600">{searchError}</div>
                            ) : suggestions.length === 0 && !isSearching ? (
                                <div className="px-4 py-3 text-xs text-gray-500">
                                    No matching places found. Try another city or area name.
                                </div>
                            ) : (
                                <ul className="max-h-60 overflow-y-auto divide-y divide-gray-100">
                                    {suggestions.map((item) => (
                                        <li key={item.id}>
                                            <button
                                                type="button"
                                                onClick={() => handleSelectSuggestion(item)}
                                                className="w-full px-4 py-2.5 text-left hover:bg-gray-50 transition-colors cursor-pointer"
                                            >
                                                <div className="text-xs font-semibold text-gray-900 line-clamp-1">
                                                    {item.shortLabel}
                                                </div>
                                                <div className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">
                                                    {item.label}
                                                </div>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                </div>

                {/* Distance */}
                <div className="flex-1">
                    <label className="block text-sm font-bold text-gray-900 mb-2">
                        Distance
                    </label>
                    <div className="relative">
                        <ArrowUpDown className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-white/70 z-10" />
                        <select
                            value={filters.distance}
                            onChange={(e) => onFilterChange("distance", e.target.value)}
                            disabled={!hasLocationCoords}
                            title={
                                hasLocationCoords
                                    ? "Filter providers within radius"
                                    : "Select or detect a location to filter by distance"
                            }
                            className="w-full bg-[#2A2A2A] text-white appearance-none pl-10 pr-10 py-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-500 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {!hasLocationCoords ? (
                                <option value={filters.distance}>
                                    Any Distance (Set location)
                                </option>
                            ) : (
                                <>
                                    <option value="5">5 Km</option>
                                    <option value="15">15 Km</option>
                                    <option value="25">25 Km</option>
                                    <option value="50">50 Km</option>
                                </>
                            )}
                        </select>
                        <ChevronDown className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-white/70 pointer-events-none" />
                    </div>
                </div>

                {/* Categories */}
                <div className="flex-1">
                    <label className="block text-sm font-bold text-gray-900 mb-2">
                        Categories
                    </label>
                    <div className="relative">
                        <List className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-white/70 z-10" />
                        <select
                            value={filters.category}
                            onChange={(e) => onFilterChange("category", e.target.value)}
                            className="w-full bg-[#2A2A2A] text-white appearance-none pl-10 pr-10 py-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-500 cursor-pointer"
                        >
                            <option value="">All Categories</option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <ChevronDown className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-white/70 pointer-events-none" />
                    </div>
                </div>

                {/* Urgency */}
                <div className="flex-1">
                    <label className="block text-sm font-bold text-gray-900 mb-2">
                        Urgency
                    </label>
                    <div className="relative">
                        <Clock className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-white/70 z-10" />
                        <select
                            value={filters.urgency}
                            onChange={(e) => onFilterChange("urgency", e.target.value)}
                            className="w-full bg-[#2A2A2A] text-white appearance-none pl-10 pr-10 py-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-500 cursor-pointer"
                        >
                            <option value="Flexible">Flexible</option>
                            <option value="Within 24h">Within 24 Hours</option>
                            <option value="Emergency">Emergency</option>
                        </select>
                        <ChevronDown className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-white/70 pointer-events-none" />
                    </div>
                </div>
            </div>

            {/* Secondary Filters */}
            <div className="flex flex-wrap justify-between items-center mt-6 gap-4">
                <div className="flex gap-3">
                    <button
                        type="button"
                        className="border border-gray-300 rounded-full px-4 py-2 flex items-center gap-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                        <Star className="w-4 h-4" /> Ratings <ChevronDown className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="border border-gray-300 rounded-full px-4 py-2 flex items-center gap-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                        <Clock className="w-4 h-4" /> Hours <ChevronDown className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="border border-gray-300 rounded-full px-4 py-2 flex items-center gap-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                        <Smartphone className="w-4 h-4" /> Mobile <ChevronDown className="w-4 h-4" />
                    </button>
                </div>

                <div className="flex items-center text-sm">
                    <span className="text-gray-500 mr-2">Sort By :</span>
                    <select
                        value={filters.sortBy}
                        onChange={(e) => onFilterChange("sortBy", e.target.value)}
                        className="font-semibold bg-transparent focus:outline-none cursor-pointer appearance-none pr-5 relative z-10"
                    >
                        <option value="Popularity">Popularity</option>
                        <option value="PriceLowHigh">Price: Low to High</option>
                        <option value="Rating">Highest Rated</option>
                    </select>
                    <ChevronDown className="w-4 h-4 -ml-4 pointer-events-none text-gray-700" />
                </div>
            </div>
        </div>
    );
}
