export interface ReverseGeocodedAddress {
    street: string;
    city: string;
    district: string;
    state: string;
    pincode: string;
}

export interface ReverseGeocodeResult {
    address: ReverseGeocodedAddress;
    coordinates: {
        type: "Point";
        coordinates: [number, number];
    };
}

export interface LocationSuggestion {
    id: string;
    shortLabel: string;
    label: string;
    lat: number;
    lng: number;
}

const searchLocationCache = new Map<string, LocationSuggestion[]>();

export const getUserLocation = async () => {
    try {
        if (!navigator.geolocation) {
            throw new Error("Geolocation is not available");
        }

        const permissionState = await navigator.permissions.query({ name: "geolocation" });
        if (permissionState.state !== "granted") {
            throw new Error("Location access denied. Please enable it in your browser settings.");
        }

        const position = await new Promise<GeolocationPosition>((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject)
        );

        return position;
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unknown location error";
        console.error("Location error : ", message);
    }
};

export const reverseGeocode = async (
    latitude: number,
    longitude: number
): Promise<ReverseGeocodeResult> => {
    const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&addressdetails=1`
    );

    if (!response.ok) {
        throw new Error("Reverse geocoding request failed");
    }

    const data = await response.json();

    return {
        address: {
            street:
                data.address?.shop ??
                data.address?.leisure ??
                data.address?.amenity ??
                data.address?.neighbourhood ??
                data.address?.road ??
                data.address?.pedestrian ??
                data.address?.suburb ??
                "",
            city:
                data.address?.suburb ??
                data.address?.town ??
                data.address?.city ??
                data.address?.village ??
                data.address?.municipality ??
                "",
            district:
                data.address?.state_district ??
                data.address?.district ??
                "",
            state: data.address?.state ?? "",
            pincode: data.address?.postcode ?? "",
        },
        coordinates: {
            type: "Point" as const,
            coordinates: [longitude, latitude] as [number, number],
        },
    };
};

/**
 * Formats a reverse-geocoded address into a concise, user-friendly location name
 * (e.g., "Maradu, Ernakulam" or "Kochi, Kerala").
 */
export const formatReverseGeocodedLabel = (result?: ReverseGeocodeResult | null): string => {
    if (!result?.address) return "Current Location";

    const { street, city, district, state } = result.address;
    const parts = [city || street, district || state]
        .map((p) => p?.trim())
        .filter((p): p is string => Boolean(p));

    const uniqueParts = Array.from(new Set(parts));
    return uniqueParts.length > 0 ? uniqueParts.slice(0, 2).join(", ") : "Current Location";
};

/**
 * Searches places via OpenStreetMap Nominatim for location autocomplete.
 * Abstracted behind `locationService` so another provider (e.g. Google Places) can be swapped in later.
 */
export const searchLocations = async (
    query: string,
    signal?: AbortSignal
): Promise<LocationSuggestion[]> => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];

    const cacheKey = trimmed.toLowerCase();
    const cached = searchLocationCache.get(cacheKey);
    if (cached) return cached;

    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        trimmed
    )}&format=json&addressdetails=1&limit=5`;

    const response = await fetch(url, { signal });
    if (!response.ok) {
        throw new Error("Location search failed");
    }

    const rawResults = (await response.json()) as Array<{
        place_id?: number | string;
        display_name?: string;
        lat?: string;
        lon?: string;
        address?: {
            suburb?: string;
            neighbourhood?: string;
            town?: string;
            city?: string;
            village?: string;
            state_district?: string;
            state?: string;
        };
    }>;

    const suggestions: LocationSuggestion[] = rawResults
        .map((item) => {
            const lat = Number(item.lat);
            const lng = Number(item.lon);
            if (Number.isNaN(lat) || Number.isNaN(lng)) return null;

            const addr = item.address;
            const primary =
                addr?.suburb ||
                addr?.neighbourhood ||
                addr?.town ||
                addr?.city ||
                addr?.village ||
                item.display_name?.split(",")[0]?.trim() ||
                "Selected Location";
            const secondary = addr?.city && addr.city !== primary
                ? addr.city
                : addr?.state_district || addr?.state || "";
            const shortLabel = [primary, secondary].filter(Boolean).join(", ");

            return {
                id: String(item.place_id ?? `${lat},${lng}`),
                shortLabel,
                label: item.display_name || shortLabel,
                lat,
                lng,
            };
        })
        .filter((item): item is LocationSuggestion => item !== null);

    searchLocationCache.set(cacheKey, suggestions);
    return suggestions;
};
