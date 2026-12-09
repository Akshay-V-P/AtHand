import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

export const api = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL}/api`,
    withCredentials: true,
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
    _retry?: boolean;
}

const SKIP_REFRESH_PATHS = [
    "/auth/login",
    "/auth/signup",
    "/auth/google",
    "/auth/refresh",
    "/auth/admin-refresh",
    "/auth/logout",
    "/auth/me",
];

let pendingAdminRefresh: Promise<void> | null = null;
let pendingUserRefresh: Promise<void> | null = null;

const isAdminPathname = (): boolean =>
    typeof window !== "undefined" && window.location.pathname.startsWith("/admin");

api.interceptors.request.use((config) => {
    if (isAdminPathname()) {
        config.headers.set("x-auth-context", "ADMIN");
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const originalRequest = error.config as RetryableRequestConfig | undefined;
        const status = error.response?.status;
        const requestUrl = originalRequest?.url ?? "";

        if (
            status !== 401 ||
            !originalRequest ||
            originalRequest._retry ||
            SKIP_REFRESH_PATHS.some((path) => requestUrl.includes(path))
        ) {
            return Promise.reject(error);
        }

        originalRequest._retry = true;
        const isAdminContext =
            originalRequest.headers?.get("x-auth-context") === "ADMIN" || isAdminPathname();

        try {
            if (isAdminContext) {
                if (!pendingAdminRefresh) {
                    pendingAdminRefresh = api
                        .post("/auth/admin-refresh")
                        .then(() => undefined)
                        .finally(() => {
                            pendingAdminRefresh = null;
                        });
                }
                await pendingAdminRefresh;
            } else {
                if (!pendingUserRefresh) {
                    pendingUserRefresh = api
                        .get("/auth/refresh")
                        .then(() => undefined)
                        .finally(() => {
                            pendingUserRefresh = null;
                        });
                }
                await pendingUserRefresh;
            }

            return api(originalRequest);
        } catch (refreshError) {
            return Promise.reject(refreshError);
        }
    }
);
