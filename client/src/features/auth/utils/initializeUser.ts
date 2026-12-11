import type { AppDispatch } from "@/store/store";
import { loginSuccess } from "../store/authSlice";
import { clearProvider, setLoading, setProvider } from "@/features/provider/store/providerSlice";
import { apiService } from "@/features/provider/applyAsProvider/services/apiService";

type LoginUserPayload = Parameters<typeof loginSuccess>[0];

/**
 * Initializes the authenticated user by setting their base data in Redux
 * and hydrating their Provider profile if one exists.
 */
export const initializeAuthenticatedUser = async (
    dispatch: AppDispatch,
    userData: LoginUserPayload
) => {
    // 1. Dispatch basic user info to authSlice
    dispatch(loginSuccess(userData));

    // 2. Conditionally fetch and hydrate Provider info if role is present
    if (userData && userData.role && userData.role.includes("PROVIDER")) {
        dispatch(setLoading(true));
        try {
            const providerResponse = await apiService.getProvider(userData.id);
            dispatch(setProvider(providerResponse?.data?.data ?? null));
        } catch (err) {
            console.error("Failed to fetch provider info during auth initialization", err);
            dispatch(setLoading(false));
        }
    } else {
        dispatch(clearProvider());
    }
};
