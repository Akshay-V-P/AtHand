import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import {
    Calendar,
    CheckCircle2,
    History,
    MapPin,
    RotateCcw,
    Star,
    Wrench,
    XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { orderApi } from "@/features/orders/api/orderApi";
import { serviceRequestApi } from "@/features/service-requests/api/serviceRequestApi";
import type { Order } from "@/features/orders/dtos/OrderDTOs";
import { useRealtimeEvents } from "@/shared/hooks/useRealtimeEvents";

type HistoryFilterTab = "ALL" | "COMPLETED" | "CANCELLED" | "CANCELLED_REQUESTS";

const PAGE_LIMIT = 10;

const getOrderHistoryBadge = (status: string) => {
    const normalized = String(status).toUpperCase();
    if (normalized === "COMPLETED") {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                <CheckCircle2 size={12} />
                Completed
            </span>
        );
    }
    if (normalized === "CLOSED_WITHOUT_REPAIR") {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                <RotateCcw size={12} />
                Closed Without Repair
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
            <XCircle size={12} />
            Cancelled
        </span>
    );
};

const extractRequestId = (order: Order): string => {
    if (typeof order.requestId === "string") return order.requestId;
    return order.requestId?._id || order.requestId?.id || "";
};

const extractProviderName = (order: Order): string => {
    if (order.providerId && typeof order.providerId === "object") {
        return order.providerId.businessName || "Service Provider";
    }
    return "Service Provider";
};

const extractServiceTitle = (order: Order): string => {
    if (order.requestId && typeof order.requestId === "object") {
        return order.requestId.title || `Order #${order.orderNumber}`;
    }
    return `Order #${order.orderNumber}`;
};

const extractCategoryName = (order: Order): string | undefined => {
    if (
        order.requestId &&
        typeof order.requestId === "object" &&
        order.requestId.categoryId &&
        typeof order.requestId.categoryId === "object"
    ) {
        return order.requestId.categoryId.name;
    }
    return undefined;
};

const extractLocationText = (order: Order): string | undefined => {
    if (order.requestId && typeof order.requestId === "object" && order.requestId.address) {
        const { area, city } = order.requestId.address;
        return [area, city].filter(Boolean).join(", ");
    }
    return undefined;
};

export default function ServiceHistoryPage() {
    const navigate = useNavigate();
    const [activeFilter, setActiveFilter] = useState<HistoryFilterTab>("ALL");
    const [page, setPage] = useState(1);

    const isCancelledRequestsTab = activeFilter === "CANCELLED_REQUESTS";

    const ordersQuery = useQuery({
        queryKey: ["customer", "orders", "history", activeFilter, page],
        queryFn: async () => {
            const statusParam =
                activeFilter === "COMPLETED" || activeFilter === "CANCELLED"
                    ? activeFilter
                    : undefined;
            const res = await orderApi.getCustomerOrders(
                page,
                PAGE_LIMIT,
                "history",
                statusParam
            );
            return res.data.data;
        },
        enabled: !isCancelledRequestsTab,
        placeholderData: keepPreviousData,
    });

    const cancelledRequestsQuery = useQuery({
        queryKey: ["customer", "service-requests", "cancelled-history", page],
        queryFn: async () => {
            const res = await serviceRequestApi.getRequests(
                page,
                PAGE_LIMIT,
                "CANCELLED",
                "history"
            );
            return res.data.data;
        },
        enabled: isCancelledRequestsTab,
        placeholderData: keepPreviousData,
    });

    useEffect(() => {
        const err = isCancelledRequestsTab
            ? cancelledRequestsQuery.error
            : ordersQuery.error;
        if (err) {
            toast.error(
                err instanceof Error ? err.message : "Failed to load service history"
            );
        }
    }, [isCancelledRequestsTab, cancelledRequestsQuery.error, ordersQuery.error]);

    useRealtimeEvents(
        ["service-request:sync", "order:sync"],
        () => {
            void ordersQuery.refetch();
            void cancelledRequestsQuery.refetch();
        },
        () => {
            void ordersQuery.refetch();
            void cancelledRequestsQuery.refetch();
        }
    );

    const orders = ordersQuery.data?.data ?? [];
    const cancelledRequests = cancelledRequestsQuery.data?.data ?? [];
    const total = isCancelledRequestsTab
        ? cancelledRequestsQuery.data?.total ?? 0
        : ordersQuery.data?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
    const isLoading = isCancelledRequestsTab
        ? cancelledRequestsQuery.isLoading
        : ordersQuery.isLoading;

    const handleFilterChange = (nextFilter: HistoryFilterTab) => {
        setActiveFilter(nextFilter);
        setPage(1);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
                        Service History
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Review your completed, cancelled, and closed service orders.
                    </p>
                </div>

                <Link
                    to="/account/my-requests"
                    className="inline-flex items-center gap-1.5 self-start sm:self-auto px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                    View Active Requests
                </Link>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap">
                {(
                    [
                        { value: "ALL", label: "All Orders" },
                        { value: "COMPLETED", label: "Completed" },
                        { value: "CANCELLED", label: "Cancelled / Closed" },
                        { value: "CANCELLED_REQUESTS", label: "Cancelled Requests" },
                    ] as const
                ).map((tab) => (
                    <button
                        key={tab.value}
                        type="button"
                        onClick={() => handleFilterChange(tab.value)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                            activeFilter === tab.value
                                ? "bg-gray-900 text-white"
                                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content */}
            {isLoading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-900" />
                </div>
            ) : isCancelledRequestsTab ? (
                cancelledRequests.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center shadow-xs">
                        <History className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                        <h2 className="text-lg font-bold text-gray-900">
                            No cancelled requests
                        </h2>
                        <p className="text-sm text-gray-500 mt-1">
                            Service requests cancelled before accepting a quote appear here.
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-4">
                        {cancelledRequests.map((req) => (
                            <div
                                key={req.id}
                                role="button"
                                tabIndex={0}
                                onClick={() =>
                                    navigate(`/service-requests/${req.id}`, {
                                        state: { from: "/account/service-history" },
                                    })
                                }
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        navigate(`/service-requests/${req.id}`, {
                                            state: { from: "/account/service-history" },
                                        });
                                    }
                                }}
                                className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                                <div className="space-y-1.5 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h3 className="text-base font-bold text-gray-900">
                                            {req.title}
                                        </h3>
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
                                            <XCircle size={12} /> Cancelled Request
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500 line-clamp-1">
                                        {req.description}
                                    </p>
                                    <div className="flex items-center gap-4 text-xs text-gray-500 pt-1">
                                        <span className="flex items-center gap-1">
                                            <MapPin size={13} />
                                            {req.address.area}, {req.address.city}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Calendar size={13} />
                                            {new Date(req.updatedAt || req.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                                <span className="self-start sm:self-center px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-semibold shrink-0">
                                    View Details
                                </span>
                            </div>
                        ))}
                    </div>
                )
            ) : orders.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center shadow-xs">
                    <div className="w-14 h-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto mb-4">
                        <History className="w-7 h-7" />
                    </div>
                    <h2 className="text-lg font-bold text-gray-900">
                        No service history yet
                    </h2>
                    <p className="text-gray-500 text-sm max-w-sm mx-auto mt-1.5">
                        Your completed and cancelled orders will appear here once a service finishes or closes.
                    </p>
                    <Link
                        to="/services"
                        className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-black transition-colors"
                    >
                        Browse Services
                    </Link>
                </div>
            ) : (
                <div className="grid gap-4">
                    {orders.map((order) => {
                        const requestId = extractRequestId(order);
                        const title = extractServiceTitle(order);
                        const providerName = extractProviderName(order);
                        const categoryName = extractCategoryName(order);
                        const locationText = extractLocationText(order);
                        const amount =
                            order.payment?.totalAmount ??
                            order.finalAmount ??
                            order.initialQuoteAmount;
                        const displayDate =
                            order.payment?.paidAt ||
                            order.completionDetails?.completedAt ||
                            order.updatedAt ||
                            order.createdAt;

                        return (
                            <div
                                key={order.id}
                                role={requestId ? "button" : undefined}
                                tabIndex={requestId ? 0 : undefined}
                                onClick={() => {
                                    if (requestId) {
                                        navigate(`/service-requests/${requestId}`, {
                                            state: { from: "/account/service-history" },
                                        });
                                    }
                                }}
                                onKeyDown={(e) => {
                                    if (requestId && (e.key === "Enter" || e.key === " ")) {
                                        e.preventDefault();
                                        navigate(`/service-requests/${requestId}`, {
                                            state: { from: "/account/service-history" },
                                        });
                                    }
                                }}
                                className={`bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                                    requestId ? "hover:shadow-md cursor-pointer" : ""
                                }`}
                            >
                                <div className="space-y-2 min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="px-2.5 py-0.5 rounded-md bg-gray-900 text-white text-[11px] font-bold tracking-wide">
                                            #{order.orderNumber}
                                        </span>
                                        {getOrderHistoryBadge(order.status)}
                                        {categoryName && (
                                            <span className="px-2.5 py-0.5 rounded-md bg-gray-100 text-gray-700 text-xs font-medium">
                                                {categoryName}
                                            </span>
                                        )}
                                    </div>

                                    <h3 className="text-base sm:text-lg font-bold text-gray-900 line-clamp-1">
                                        {title}
                                    </h3>

                                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 font-medium">
                                        <span className="flex items-center gap-1.5 text-gray-700">
                                            <Wrench size={13} className="text-gray-400" />
                                            {providerName}
                                        </span>
                                        {locationText && (
                                            <span className="flex items-center gap-1">
                                                <MapPin size={13} className="text-gray-400" />
                                                {locationText}
                                            </span>
                                        )}
                                        {displayDate && (
                                            <span className="flex items-center gap-1">
                                                <Calendar size={13} className="text-gray-400" />
                                                {new Date(displayDate).toLocaleDateString()}
                                            </span>
                                        )}
                                        {order.review?.rating && (
                                            <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                                                <Star size={13} className="fill-amber-400 text-amber-400" />
                                                Rated {order.review.rating}/5
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center justify-between md:flex-col md:items-end gap-2 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-gray-100">
                                    <div className="text-left md:text-right">
                                        <p className="text-sm sm:text-base font-extrabold text-gray-900">
                                            ₹{Number(amount || 0).toLocaleString("en-IN")}
                                        </p>
                                        {order.payment?.status && (
                                            <p className="text-[11px] font-semibold text-gray-500">
                                                {order.payment.status}
                                                {order.payment.paymentMethod
                                                    ? ` • ${order.payment.paymentMethod}`
                                                    : ""}
                                            </p>
                                        )}
                                    </div>

                                    {requestId && (
                                        <span className="px-3.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold">
                                            View Details
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Pagination */}
            {!isLoading && totalPages > 1 && (
                <div className="flex justify-center items-center gap-4 pt-2">
                    <button
                        type="button"
                        disabled={page === 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-semibold disabled:opacity-50 shadow-xs cursor-pointer"
                    >
                        Previous
                    </button>
                    <span className="text-gray-700 text-xs font-semibold">
                        Page {page} of {totalPages}
                    </span>
                    <button
                        type="button"
                        disabled={page === totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-semibold disabled:opacity-50 shadow-xs cursor-pointer"
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
}
