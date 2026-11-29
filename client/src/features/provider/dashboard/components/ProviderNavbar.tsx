import { Link } from "react-router-dom";
import { UserCircle } from "lucide-react";
import { useAppSelector } from "@/hooks/storeHook";
import { NotificationBell } from "@/features/notification/components/NotificationBell";

export default function ProviderNavbar() {
    const { isAuthenticated, user } = useAppSelector((state) => state.auth);
    const provider = useAppSelector((state) => state.provider);

    const displayName = provider.businessName || user?.name || "Provider";

    return (
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 z-20 relative shrink-0">
            <Link to="/provider/dashboard" className="flex items-center gap-1">
                <span className="text-2xl font-bold text-gray-900 tracking-tight">At.Hand</span>
                <span className="text-2xl font-bold text-red-500 tracking-tight">Pro</span>
            </Link>

            <div className="flex items-center gap-4">
                <Link
                    to="/"
                    className="hidden sm:inline-flex text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
                >
                    Customer View
                </Link>

                {isAuthenticated && <NotificationBell role="PROVIDER" />}

                <Link
                    to="/provider/dashboard/account"
                    className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors"
                >
                    <UserCircle className="w-6 h-6 text-gray-600" />
                    <span className="hidden sm:inline max-w-[160px] truncate">{displayName}</span>
                </Link>
            </div>
        </header>
    );
}
