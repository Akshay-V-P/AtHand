import type { ReactNode } from "react";
import {
    BookOpen,
    Camera,
    Car,
    Droplets,
    Hammer,
    Laptop,
    LayoutGrid,
    Paintbrush,
    Sparkles,
    Tv,
    Wind,
    Wrench,
    Zap,
} from "lucide-react";

interface CategoryCardProp {
    icon?: ReactNode | string;
    slug?: string;
    title: string;
    subtitle: string;
    isActive?: boolean;
    onClick?: () => void;
}

function getFallbackCategoryIcon(slugOrTitle: string): ReactNode {
    const key = slugOrTitle.toLowerCase();

    if (key.includes("electronic") || key.includes("tv")) return <Tv className="w-5 h-5" />;
    if (key.includes("appliance") || key.includes("laptop") || key.includes("computer"))
        return <Laptop className="w-5 h-5" />;
    if (key.includes("ac") || key.includes("hvac") || key.includes("cooling"))
        return <Wind className="w-5 h-5" />;
    if (key.includes("plumb") || key.includes("water")) return <Droplets className="w-5 h-5" />;
    if (key.includes("electri")) return <Zap className="w-5 h-5" />;
    if (key.includes("clean")) return <Sparkles className="w-5 h-5" />;
    if (key.includes("carpent") || key.includes("furniture")) return <Hammer className="w-5 h-5" />;
    if (key.includes("paint")) return <Paintbrush className="w-5 h-5" />;
    if (key.includes("auto") || key.includes("car") || key.includes("vehicle"))
        return <Car className="w-5 h-5" />;
    if (key.includes("edu") || key.includes("tutor")) return <BookOpen className="w-5 h-5" />;
    if (key.includes("photo")) return <Camera className="w-5 h-5" />;
    if (key.includes("all")) return <LayoutGrid className="w-5 h-5" />;

    return <Wrench className="w-5 h-5" />;
}

const CategoryCard = ({
    icon,
    slug,
    title,
    subtitle,
    isActive = false,
    onClick,
}: CategoryCardProp) => {
    const renderedIcon =
        typeof icon === "string" && icon.trim()
            ? icon
            : icon || getFallbackCategoryIcon(slug || title);

    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={isActive}
            className={`flex flex-col items-start text-left p-4 rounded-2xl min-w-[155px] min-h-32 sm:min-h-28 shrink-0 cursor-pointer transition-all border ${
                isActive
                    ? "bg-[#2A2A2A] text-white border-transparent shadow-md"
                    : "bg-white text-gray-800 border-2 border-[#DCDCDC] hover:border-gray-400"
            }`}
        >
            <div
                className={`mb-3 w-9 h-9 rounded-xl flex items-center justify-center text-lg ${
                    isActive ? "bg-white/15 text-white" : "bg-gray-100 text-gray-700"
                }`}
            >
                {renderedIcon}
            </div>
            <h3 className="font-semibold text-sm line-clamp-1">{title}</h3>
            <p className={`text-xs mt-1 ${isActive ? "text-gray-300" : "text-gray-500"}`}>
                {subtitle}
            </p>
        </button>
    );
};

export default CategoryCard;
