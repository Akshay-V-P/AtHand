import { Navigate, Outlet } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/hooks/storeHook";
import { useEffect, useState } from "react";
import { apiService } from "../services/apiService";
import { setProvider } from "@/features/provider/store/providerSlice";

interface ProtectApplicationProps {
    mode?: "onboarding" | "verify";
}

const ProtectApplication = ({ mode = "onboarding" }: ProtectApplicationProps) => {
    const user = useAppSelector((state) => state.auth.user);
    const provider = useAppSelector((state) => state.provider);
    const dispatch = useAppDispatch();
    const [isChecking, setIsChecking] = useState<boolean>(Boolean(user?.id) && !provider.hasChecked);

    useEffect(() => {
        if (!user?.id || provider.hasChecked) return;

        let cancelled = false;
        apiService
            .getProvider(user.id)
            .then((response) => {
                if (!cancelled) {
                    dispatch(setProvider(response.data?.data ?? null));
                }
            })
            .catch((error) => {
                if (!cancelled) {
                    console.error(error);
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
    }, [user?.id, provider.hasChecked, dispatch]);

    if (isChecking || provider.isLoading) {
        return <div className="p-8 text-center text-sm text-gray-500">Loading...</div>;
    }

    if (provider.status === "ACTIVE") {
        return <Navigate to="/provider/dashboard" replace />;
    }

    if (provider.status === "BLOCKED") {
        return <Navigate to="/" replace />;
    }

    if (mode === "verify") {
        if (!provider.id || provider.status === "DRAFT") {
            return <Navigate to="/apply-provider/business" replace />;
        }
        return <Outlet />;
    }

    if (provider.status === "PENDING") {
        return <Navigate to="/apply-provider/verify" replace />;
    }

    return <Outlet />;
};

export default ProtectApplication;
