import { useAppSelector } from "@/hooks/storeHook";
import { NotificationBell } from "@/features/notification/components/NotificationBell";

const Navbar = () => {
    const { admin, isAuthenticated } = useAppSelector((state) => state.admin);

    return (
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-8 relative z-20 shrink-0">
            <div>
                <button className="flex items-center space-x-2 bg-gray-100 px-3 py-1.5 rounded-lg text-sm text-gray-700 border border-gray-200">
                    <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>Maradu</span>
                    <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
            </div>

            <div className="flex items-center space-x-6">
                {isAuthenticated && <NotificationBell role="ADMIN" />}
                <div className="flex items-center space-x-3 text-right">
                    <div>
                        <p className="text-sm font-bold text-gray-900 leading-none">
                            {admin?.name || "Admin Profile"}
                        </p>
                        <p className="text-[10px] font-bold text-gray-500 mt-1 uppercase tracking-wider">
                            System Superuser
                        </p>
                    </div>
                    <img
                        className="h-10 w-10 rounded-full border border-gray-200 object-cover"
                        src={admin?.profilePhotoUrl || "https://i.pravatar.cc/150?img=11"}
                        alt={admin?.name || "Admin"}
                    />
                </div>
            </div>
        </header>
    );
};

export default Navbar;
