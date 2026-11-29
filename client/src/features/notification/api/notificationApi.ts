import { api } from "@/services/axios";
import type { UserRole } from "@/features/auth/enums/UserRole";
import type {
    GetNotificationsParams,
    NotificationPayload,
    PaginatedNotificationsResponse,
} from "../types/notification.types";

export interface ApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
}

export const notificationApi = {
    getNotifications: (params?: GetNotificationsParams) =>
        api.get<ApiResponse<PaginatedNotificationsResponse>>("/notifications", {
            params,
        }),

    getNotificationById: (id: string, role?: UserRole) =>
        api.get<ApiResponse<NotificationPayload>>(`/notifications/${id}`, {
            params: role === "ADMIN" ? { role } : undefined,
        }),

    markAsRead: (id: string, role?: UserRole) =>
        api.patch<ApiResponse<NotificationPayload>>(
            `/notifications/${id}/read`,
            undefined,
            { params: role === "ADMIN" ? { role } : undefined }
        ),

    markAllAsRead: (role?: UserRole) =>
        api.patch<ApiResponse<{ modifiedCount: number }>>(
            "/notifications/read-all",
            undefined,
            { params: role ? { role } : undefined }
        ),

    deleteNotification: (id: string, role?: UserRole) =>
        api.delete<ApiResponse<void>>(`/notifications/${id}`, {
            params: role === "ADMIN" ? { role } : undefined,
        }),
};
