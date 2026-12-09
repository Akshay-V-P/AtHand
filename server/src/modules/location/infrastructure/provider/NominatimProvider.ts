import { LocationResult } from "../../domain/entities/LocationResult";
import { IGeocodingProvider } from "../../domain/interfaces/IGeocodingProvider";

export class NominatimProvider implements IGeocodingProvider{

    async search(query: string): Promise<LocationResult[]> {
        const url = new URL(
            "https://nominatim.openstreetmap.org/search"
        )

        url.searchParams.set("q", query);
        url.searchParams.set("format", "jsonv2");
        url.searchParams.set("countrycodes", "in");
        url.searchParams.set("limit", "5");
        url.searchParams.set("addressdetails", "1");

        const response = await fetch(url, {
            headers: {
                "User-Agent": `AtHand/1.0 (contact: ${process.env.EMAIL_USER})`
            }
        });

        if (!response.ok) {
            throw new Error("Nominatim request failed");
        }

        const data = await response.json()

        return data.map((item: any) => ({
            placeId: String(item.place_id),
            displayName: item.display_name,
            latitude: Number(item.lat),
            longitude: Number(item.lon),
            type:item.type
        }))

    }
}