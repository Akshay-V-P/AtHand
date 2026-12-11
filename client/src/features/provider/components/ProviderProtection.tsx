import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import toast from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "@/hooks/storeHook";
import { apiService } from "../applyAsProvider/services/apiService";
import { setProvider } from "../store/providerSlice";

interface DeniedRedirectProps {
    to: string;
    message?: string;
}

const DeniedRedirect = ({ to, message }: DeniedRedirectProps) => {
    useEffect(() => {
        if (message) {
            toast.error(message, { id: "provider-route-restricted" });
        }
    }, [message]);

    return <Navigate to={to} replace />;
};

/**
 * Route guard ensuring only authenticated users with an ACTIVE provider account
 * can access `/provider/dashboard/*` routes.
 */
const ProviderProtection = () => {
    const dispatch = useAppDispatch();
    const user = useAppSelector((state) => state.auth.user);
    const provider = useAppSelector((state) => state.provider);

    const needsServerCheck = Boolean(user?.id) && (!provider.hasChecked || provider.status !== "ACTIVE");
    const [isChecking, setIsChecking] = useState<boolean>(needsServerCheck);

    useEffect(() => {
        if (!user?.id) return;
        if (provider.hasChecked && provider.status === "ACTIVE") {
            return;
        }

        let cancelled = false;
        apiService
            .getProvider(user.id)
            .then((response) => {
                if (cancelled) return;
                dispatch(setProvider(response.data?.data ?? null));
            })
            .catch((error) => {
                if (!cancelled) {
                    console.error("Failed to verify provider access:", error);
                    dispatch(setProvider(null));
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setIsChecking(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [user?.id, provider.hasChecked, provider.status, dispatch]);

    if (isChecking || provider.isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3 text-gray-500">
                    <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                    <p className="text-sm font-medium">Verifying provider access...</p>
                </div>
            </div>
        );
    }

    if (!provider.id) {
        return (
            <DeniedRedirect
                to="/"
                message="Provider account required to access the Provider Dashboard."
            />
        );
    }

    if (provider.status === "DRAFT") {
        return (
            <DeniedRedirect
                to="/apply-provider/business"
                message="Please complete your provider application first."
            />
        );
    }

    if (provider.status === "PENDING") {
        return (
            <DeniedRedirect
                to="/apply-provider/verify"
                message="Your provider application is currently under review."
            />
        );
    }

    if (provider.status !== "ACTIVE") {
        return (
            <DeniedRedirect
                to="/"
                message="Your provider account is not active."
            />
        );
    }

    return <Outlet />;
};

export default ProviderProtection;
