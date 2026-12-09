import { useState, useEffect } from "react";
import { MapPin, Star } from "lucide-react";
import { resolveDisplayUrl } from "@/services/imageService";

interface ServiceCardProp {
    title: string;
    location: string;
    price: string | number;
    pricingType?: string;
    rating: string | number;
    reviewCount?: number;
    mediaKeys?: string[];
    providerName?: string;
    categoryName?: string;
    distanceKm?: number;
    onClick?: () => void;
}

const ServiceCard = ({
    title,
    location,
    price,
    pricingType,
    rating,
    reviewCount,
    mediaKeys,
    providerName,
    categoryName,
    distanceKm,
    onClick,
}: ServiceCardProp) => {
    const firstMediaKey = mediaKeys?.[0];
    const [imageState, setImageState] = useState<{ key?: string; url: string | null }>({
        url: null,
    });

    useEffect(() => {
        if (!firstMediaKey) return;
        let isMounted = true;

        resolveDisplayUrl(firstMediaKey)
            .then((url) => {
                if (isMounted) {
                    setImageState({ key: firstMediaKey, url: url || null });
                }
            })
            .catch(console.error);

        return () => {
            isMounted = false;
        };
    }, [firstMediaKey]);

    const imageUrl = firstMediaKey && imageState.key === firstMediaKey ? imageState.url : null;
    const numericRating = typeof rating === "number" ? rating : parseFloat(rating);
    const formattedRating =
        !Number.isNaN(numericRating) && numericRating > 0 ? numericRating.toFixed(1) : "New";

    return (
        <div
            role={onClick ? "button" : undefined}
            tabIndex={onClick ? 0 : undefined}
            onClick={onClick}
            onKeyDown={(e) => {
                if (onClick && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onClick();
                }
            }}
            className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col min-w-[260px] w-[270px] shrink-0 cursor-pointer hover:shadow-md transition-shadow"
        >
            <div className="relative w-full h-40 bg-gray-100 rounded-xl mb-4 overflow-hidden">
                {imageUrl ? (
                    <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
                ) : (
                    <div className="w-full h-full bg-gradient-to-br from-indigo-100 to-purple-200 flex items-center justify-center text-indigo-600 text-2xl font-bold">
                        {title.charAt(0).toUpperCase() || "S"}
                    </div>
                )}
                {categoryName && (
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/90 backdrop-blur-xs text-gray-800 shadow-xs">
                        {categoryName}
                    </span>
                )}
            </div>

            <div className="flex items-center justify-between text-xs font-bold mb-2">
                <span className="text-green-600 flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    {formattedRating}
                    {typeof reviewCount === "number" && reviewCount > 0 && (
                        <span className="text-gray-400 font-normal">({reviewCount})</span>
                    )}
                </span>
                {providerName && (
                    <span className="text-gray-500 font-medium truncate max-w-[130px]">
                        {providerName}
                    </span>
                )}
            </div>

            <h3 className="font-bold text-gray-900 text-base leading-tight line-clamp-1">{title}</h3>

            <div className="flex justify-between items-end mt-4 pt-3 border-t border-gray-100">
                <span className="text-gray-500 text-xs flex items-center gap-1 truncate max-w-[135px]">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                        {typeof distanceKm === "number" ? `${distanceKm.toFixed(1)} km • ` : ""}
                        {location}
                    </span>
                </span>
                <span className="font-bold text-blue-600 border border-blue-100 bg-blue-50 px-2.5 py-1 rounded-lg text-xs whitespace-nowrap">
                    ₹{price}
                    {pricingType === "HOURLY" ? "/hr" : ""}
                </span>
            </div>
        </div>
    );
};

export default ServiceCard;
