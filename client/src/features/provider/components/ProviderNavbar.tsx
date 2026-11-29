import { Link } from "react-router-dom";
import { UserCircle } from "lucide-react";
import { useAppSelector } from "@/hooks/storeHook";
import { NotificationBell } from "@/features/notification/components/NotificationBell";

const ProviderNavbar = () => {
    const { isAuthenticated } = useAppSelector((state) => state.auth);

    return (
        <header className="h-16 border-b border-gray-100 flex items-center justify-between px-6 lg:px-8 bg-white z-20 relative shrink-0">
            <Link to="/" className="text-2xl font-bold tracking-tight">
                At.Hand <span className="text-red-500">Pro</span>
            </Link>
            <div className="flex items-center gap-4 text-blue-600 font-medium">
                {isAuthenticated && <NotificationBell role="PROVIDER" />}
                <span className="hover:underline cursor-pointer">Help</span>
                <Link to="/account/profile" aria-label="Account profile">
                    <UserCircle className="h-6 w-6" />
                </Link>
            </div>
        </header>
    );
};

export default ProviderNavbar;
