import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import type { UserRole } from "@/features/auth/enums/UserRole";
import { useNotifications } from "../hooks/useNotification";
import {
    getNotificationId,
    type NotificationListItem,
    type NotificationPayload,
} from "../types/notification.types";
import { NotificationModal } from "./NotificationModal";

interface NotificationBellProps {
    role?: UserRole;
    buttonClassName?: string;
    autoMarkAllOnOpen?: boolean;
}

export const NotificationBell = ({
    role,
    buttonClassName = "relative p-1.5 rounded-full text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-300",
    autoMarkAllOnOpen = true,
}: NotificationBellProps) => {
    const navigate = useNavigate();
    const [openNotification, setOpenNotification] = useState(false);
    const containerRef = useRef<HTMLDivElement | null>(null);

    const {
        notifications,
        unreadCount,
        isLoading,
        markAsRead,
        markAllAsRead,
    } = useNotifications({ role });

    const notificationItems = useMemo<NotificationListItem[]>(() => {
        return notifications.map((notification, index) => ({
            id: getNotificationId(notification, index),
            notification,
            isRead: Boolean(notification.isRead),
        }));
    }, [notifications]);

    const handleToggle = () => {
        if (!openNotification) {
            if (autoMarkAllOnOpen && unreadCount > 0) {
                markAllAsRead();
            }
            setOpenNotification(true);
        } else {
            setOpenNotification(false);
        }
    };

    const handleClose = useCallback(() => {
        setOpenNotification(false);
    }, []);

    const handleNotificationClick = useCallback(
        (notification: NotificationPayload) => {
            const ticketId =
                typeof notification.data?.ticketId === "string"
                    ? notification.data.ticketId
                    : undefined;
            if (!ticketId) return;

            setOpenNotification(false);
            if (role === "PROVIDER") {
                navigate(`/provider/dashboard/tickets/${ticketId}`);
            } else if (role === "ADMIN") {
                navigate(`/admin/resolution-center/${ticketId}`);
            } else {
                navigate(`/account/tickets/${ticketId}`);
            }
        },
        [navigate, role]
    );

    useEffect(() => {
        if (!openNotification) return;

        const handlePointerDownOutside = (event: PointerEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setOpenNotification(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpenNotification(false);
            }
        };

        document.addEventListener("pointerdown", handlePointerDownOutside);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDownOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [openNotification]);

    return (
        <div ref={containerRef} className="relative flex items-center">
            <button
                type="button"
                onClick={handleToggle}
                aria-label="Notifications"
                aria-expanded={openNotification}
                aria-haspopup="dialog"
                className={buttonClassName}
            >
                <Bell className="w-[21px] h-[21px]" />
                {unreadCount > 0 && (
                    <span
                        aria-label={`${unreadCount} unread notifications`}
                        className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold leading-none ring-2 ring-white"
                    >
                        {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                )}
            </button>

            <NotificationModal
                isOpen={openNotification}
                notifications={notificationItems}
                unreadCount={unreadCount}
                isLoading={isLoading}
                onClose={handleClose}
                onMarkAsRead={markAsRead}
                onMarkAllAsRead={markAllAsRead}
                onNotificationClick={handleNotificationClick}
            />
        </div>
    );
};
