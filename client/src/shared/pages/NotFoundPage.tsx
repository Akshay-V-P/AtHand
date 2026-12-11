import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Compass, Home, SearchX } from "lucide-react";
import { Button } from "@/shared/components/Button";

export default function NotFoundPage() {
    const location = useLocation();
    const navigate = useNavigate();

    const isAdminPath = location.pathname.startsWith("/admin");
    const isProviderPath = location.pathname.startsWith("/provider");

    const primaryDestination = isAdminPath
        ? "/admin/dashboard"
        : isProviderPath
        ? "/provider/dashboard"
        : "/";

    const primaryLabel = isAdminPath
        ? "Go to Admin Dashboard"
        : isProviderPath
        ? "Go to Provider Dashboard"
        : "Back to Home";

    const handleGoBack = () => {
        if (window.history.length > 1) {
            navigate(-1);
            return;
        }
        navigate(primaryDestination, { replace: true });
    };

    return (
        <div className="min-h-screen bg-white flex flex-col justify-between p-4 sm:p-8">
            {/* Top Brand Bar */}
            <header className="max-w-6xl w-full mx-auto flex items-center justify-between py-2">
                <Link
                    to={primaryDestination}
                    className="text-2xl font-extrabold text-gray-900 tracking-tight"
                >
                    At<span className="text-red-500">.</span>Hand
                </Link>
            </header>

            {/* Main 404 Card */}
            <main className="flex-1 flex items-center justify-center py-8">
                <div className="w-full max-w-2xl bg-gradient-to-br from-[#d4f0ff] via-[#e4f6fb] to-[#f6fbe3] rounded-3xl sm:rounded-[2.5rem] p-8 sm:p-12 md:p-14 shadow-sm border border-sky-100 text-center">
                    <div className="mx-auto w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white shadow-sm flex items-center justify-center text-gray-800 mb-6">
                        <SearchX className="w-8 h-8 sm:w-10 sm:h-10 text-indigo-600" />
                    </div>

                    <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-white/90 text-indigo-700 border border-indigo-100 shadow-2xs mb-4">
                        Error 404
                    </span>

                    <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
                        Page not found
                    </h1>

                    <p className="mt-3 text-sm sm:text-base text-gray-600 max-w-md mx-auto leading-relaxed">
                        The page{" "}
                        <code className="px-2 py-0.5 rounded-md bg-white/80 text-gray-800 font-mono text-xs sm:text-sm break-all">
                            {location.pathname}
                        </code>{" "}
                        does not exist or may have been moved.
                    </p>

                    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                        <Link to={primaryDestination} className="w-full sm:w-auto">
                            <Button className="w-full sm:w-auto inline-flex items-center justify-center gap-2">
                                <Home className="w-4 h-4" />
                                {primaryLabel}
                            </Button>
                        </Link>

                        {!isAdminPath && !isProviderPath && (
                            <Link to="/services" className="w-full sm:w-auto">
                                <button
                                    type="button"
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-medium text-sm bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 shadow-2xs transition-colors cursor-pointer"
                                >
                                    <Compass className="w-4 h-4 text-indigo-600" />
                                    Browse Services
                                </button>
                            </Link>
                        )}

                        <button
                            type="button"
                            onClick={handleGoBack}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm text-gray-600 hover:text-gray-900 hover:bg-white/60 transition-colors cursor-pointer"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Go Back
                        </button>
                    </div>
                </div>
            </main>

            <footer className="max-w-6xl w-full mx-auto text-center text-xs text-gray-400 py-2">
                At.Hand Services Platform
            </footer>
        </div>
    );
}
