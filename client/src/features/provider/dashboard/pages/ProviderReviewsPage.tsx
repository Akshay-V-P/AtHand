import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
    ChevronLeft,
    ChevronRight,
    Clock,
    CornerDownRight,
    Download,
    MessageSquare,
    RefreshCw,
    Send,
    Star,
    X,
} from "lucide-react";
import { useAppSelector } from "@/hooks/storeHook";
import { orderApi } from "@/features/orders/api/orderApi";
import type {
    ProviderManagedReviewItem,
    ProviderReviewFilter,
    ProviderReviewsResponse,
} from "@/features/orders/dtos/OrderDTOs";
import { useRealtimeEvents } from "@/shared/hooks/useRealtimeEvents";

const formatRelativeTime = (dateString?: string): string => {
    if (!dateString) return "";
    const parsed = new Date(dateString);
    if (Number.isNaN(parsed.getTime())) return "";

    const diffMs = Math.max(0, Date.now() - parsed.getTime());
    const mins = Math.floor(diffMs / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);

    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days} days ago`;

    return parsed.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
};

const formatReplyTimestamp = (dateString?: string): string => {
    if (!dateString) return "";
    const parsed = new Date(dateString);
    if (Number.isNaN(parsed.getTime())) return "";

    const now = new Date();
    const isToday =
        parsed.getFullYear() === now.getFullYear() &&
        parsed.getMonth() === now.getMonth() &&
        parsed.getDate() === now.getDate();

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
        parsed.getFullYear() === yesterday.getFullYear() &&
        parsed.getMonth() === yesterday.getMonth() &&
        parsed.getDate() === yesterday.getDate();

    const timePart = parsed.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (isToday) return `today at ${timePart}`;
    if (isYesterday) return `yesterday at ${timePart}`;
    return `${parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at ${timePart}`;
};

const formatResponseDuration = (hours: number | null): string => {
    if (hours === null || Number.isNaN(hours)) return "—";
    if (hours < 1) {
        const mins = Math.max(1, Math.round(hours * 60));
        return `${mins}m`;
    }
    if (hours < 24) return `${hours.toFixed(1)}h`;
    const days = hours / 24;
    return `${days.toFixed(1)}d`;
};

const getInitials = (name?: string): string => {
    if (!name) return "VC";
    return name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");
};

const badgeToneClasses = [
    "bg-emerald-50 text-emerald-700 border-emerald-100",
    "bg-indigo-50 text-indigo-700 border-indigo-100",
    "bg-amber-50 text-amber-700 border-amber-100",
    "bg-sky-50 text-sky-700 border-sky-100",
];

const getBadgeTone = (seed: string): string => {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
        hash = seed.charCodeAt(i) + ((hash << 5) - hash);
    }
    return badgeToneClasses[Math.abs(hash) % badgeToneClasses.length];
};

const PAGE_LIMIT = 10;

export default function ProviderReviewsPage() {
    const providerId = useAppSelector((state) => state.provider?.id || state.auth?.user?.id);

    const [data, setData] = useState<ProviderReviewsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<ProviderReviewFilter>("all");
    const [categoryId, setCategoryId] = useState<string>("all");
    const [page, setPage] = useState(1);

    const [activeReplyOrderId, setActiveReplyOrderId] = useState<string | null>(null);
    const [replyDraft, setReplyDraft] = useState("");
    const [submittingReplyId, setSubmittingReplyId] = useState<string | null>(null);

    const fetchReviews = useCallback(
        async (silent = false) => {
            if (!providerId) return;
            try {
                if (!silent) setLoading(true);
                const res = await orderApi.getProviderReviews({
                    providerId,
                    page,
                    limit: PAGE_LIMIT,
                    filter,
                    categoryId,
                });
                if (res.data.success && res.data.data) {
                    setData(res.data.data);
                }
            } catch (error: unknown) {
                if (!silent) {
                    const errMsg =
                        (error as { response?: { data?: { message?: string } } })?.response?.data
                            ?.message || "Failed to load reviews";
                    toast.error(errMsg);
                }
            } finally {
                if (!silent) setLoading(false);
            }
        },
        [providerId, page, filter, categoryId]
    );

    useEffect(() => {
        if (!providerId) return;

        let cancelled = false;
        orderApi
            .getProviderReviews({
                providerId,
                page,
                limit: PAGE_LIMIT,
                filter,
                categoryId,
            })
            .then((res) => {
                if (cancelled) return;
                if (res.data.success && res.data.data) {
                    setData(res.data.data);
                }
            })
            .catch((error: unknown) => {
                if (cancelled) return;
                const errMsg =
                    (error as { response?: { data?: { message?: string } } })?.response?.data
                        ?.message || "Failed to load reviews";
                toast.error(errMsg);
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [providerId, page, filter, categoryId]);

    useRealtimeEvents(
        ["order:sync"],
        () => {
            void fetchReviews(true);
        },
        () => {
            void fetchReviews(true);
        },
        Boolean(providerId)
    );

    const handleOpenReply = (item: ProviderManagedReviewItem) => {
        setActiveReplyOrderId(item.orderId);
        setReplyDraft(item.reply?.message || "");
    };

    const handleCancelReply = () => {
        setActiveReplyOrderId(null);
        setReplyDraft("");
    };

    const handleSubmitReply = async (orderId: string) => {
        const trimmed = replyDraft.trim();
        if (!trimmed) {
            toast.error("Please enter a response before submitting");
            return;
        }

        try {
            setSubmittingReplyId(orderId);
            const res = await orderApi.replyToReview(orderId, trimmed);
            if (res.data.success) {
                toast.success("Response published");
                setActiveReplyOrderId(null);
                setReplyDraft("");
                await fetchReviews(true);
            }
        } catch (error: unknown) {
            const errMsg =
                (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                "Failed to save response";
            toast.error(errMsg);
        } finally {
            setSubmittingReplyId(null);
        }
    };

    const handleExportReport = () => {
        const items = data?.items ?? [];
        if (items.length === 0) {
            toast.error("No reviews available to export");
            return;
        }

        const escapeCsv = (value: string) => `"${String(value).replace(/"/g, '""')}"`;
        const headers = [
            "Order Number",
            "Customer",
            "Service",
            "Category",
            "Rating",
            "Comment",
            "Reviewed At",
            "Provider Reply",
            "Replied At",
        ];

        const rows = items.map((item) => [
            escapeCsv(item.orderNumber),
            escapeCsv(item.customerName),
            escapeCsv(item.serviceTitle),
            escapeCsv(item.categoryName || ""),
            String(item.rating),
            escapeCsv(item.comment),
            escapeCsv(item.reviewedAt),
            escapeCsv(item.reply?.message || ""),
            escapeCsv(item.reply?.repliedAt || ""),
        ]);

        const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `provider-reviews-page-${page}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.success("Reviews report downloaded");
    };

    const stats = data?.stats ?? {
        averageRating: 0,
        totalReviews: 0,
        unrepliedCount: 0,
        repliedCount: 0,
        responseRate: 0,
        avgResponseTimeHours: null,
        ratingBreakdown: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0, percentage: 0 })),
    };

    const items = data?.items ?? [];
    const totalItems = data?.totalItems ?? 0;
    const totalPages = data?.totalPages ?? 1;
    const categories = data?.categories ?? [];

    const startEntry = totalItems === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
    const endEntry = Math.min(page * PAGE_LIMIT, totalItems);

    const filterTabs: Array<{ id: ProviderReviewFilter; label: string }> = [
        { id: "all", label: "All Reviews" },
        { id: "unreplied", label: `Unreplied (${stats.unrepliedCount})` },
        { id: "five_star", label: "5-Star" },
        { id: "low_rated", label: "Low Rated" },
    ];

    return (
        <div className="max-w-6xl mx-auto p-6 sm:p-8 space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                        Review Management
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Track and respond to customer feedback to improve your service rating.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleExportReport}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer self-start sm:self-auto"
                >
                    <Download size={14} />
                    Export Report
                </button>
            </div>

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Average Rating + Distribution */}
                <div className="md:col-span-6 bg-white rounded-2xl border border-gray-200/80 p-5 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500">Average Rating</span>
                        {stats.totalReviews > 0 && (
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600">
                                {stats.totalReviews} {stats.totalReviews === 1 ? "review" : "reviews"}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-4">
                        <span className="text-4xl font-black text-gray-900 tracking-tight">
                            {stats.totalReviews > 0 ? stats.averageRating.toFixed(1) : "0.0"}
                        </span>
                        <div>
                            <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((s) => (
                                    <Star
                                        key={s}
                                        size={16}
                                        className={
                                            stats.totalReviews > 0 && s <= Math.round(stats.averageRating)
                                                ? "fill-amber-400 text-amber-400"
                                                : "fill-gray-200 text-gray-200"
                                        }
                                    />
                                ))}
                            </div>
                            <p className="text-xs text-gray-500 mt-1">
                                Based on {stats.totalReviews.toLocaleString()} reviews
                            </p>
                        </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                        {stats.ratingBreakdown.map((row) => (
                            <div key={row.stars} className="flex items-center gap-3 text-xs">
                                <span className="w-3 font-semibold text-gray-600">{row.stars}</span>
                                <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                                        style={{ width: `${row.percentage}%` }}
                                    />
                                </div>
                                <span className="w-9 text-right text-gray-500 font-medium">
                                    {row.percentage}%
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Response Rate Card */}
                <div className="md:col-span-3 bg-white rounded-2xl border border-gray-200/80 p-5 shadow-2xs flex flex-col justify-between">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <MessageSquare size={18} />
                    </div>
                    <div className="mt-4">
                        <span className="text-xs font-semibold text-gray-500 block">Response Rate</span>
                        <span className="text-3xl font-black text-gray-900 mt-1 block">
                            {stats.responseRate.toFixed(1)}%
                        </span>
                    </div>
                    <p className="text-xs font-medium text-emerald-600 mt-3">
                        {stats.repliedCount} of {stats.totalReviews} replied
                    </p>
                </div>

                {/* Avg Response Time Card */}
                <div className="md:col-span-3 bg-white rounded-2xl border border-gray-200/80 p-5 shadow-2xs flex flex-col justify-between">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <Clock size={18} />
                    </div>
                    <div className="mt-4">
                        <span className="text-xs font-semibold text-gray-500 block">
                            Avg Response Time
                        </span>
                        <span className="text-3xl font-black text-gray-900 mt-1 block">
                            {formatResponseDuration(stats.avgResponseTimeHours)}
                        </span>
                    </div>
                    <p className="text-xs font-medium text-gray-500 mt-3">
                        {stats.unrepliedCount > 0
                            ? `${stats.unrepliedCount} awaiting reply`
                            : "All caught up"}
                    </p>
                </div>
            </div>

            {/* Filter Tabs & Category Dropdown */}
            <div className="bg-white rounded-2xl border border-gray-200/80 p-3 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                    {filterTabs.map((tab) => {
                        const isActive = filter === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                    setFilter(tab.id);
                                    setPage(1);
                                }}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                                    isActive
                                        ? "bg-indigo-600 text-white shadow-2xs"
                                        : "text-gray-600 hover:bg-gray-100"
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <select
                        value={categoryId}
                        onChange={(e) => {
                            setCategoryId(e.target.value);
                            setPage(1);
                        }}
                        aria-label="Filter by service category"
                        className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                    >
                        <option value="all">All Service Categories</option>
                        {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                                {cat.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Reviews Feed */}
            {loading ? (
                <div className="flex justify-center items-center py-20 bg-white rounded-2xl border border-gray-200/80">
                    <RefreshCw className="w-7 h-7 animate-spin text-indigo-600" />
                </div>
            ) : items.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-200/80 p-14 text-center space-y-2">
                    <Star className="w-10 h-10 text-gray-300 mx-auto" />
                    <h3 className="text-base font-bold text-gray-900">No reviews found</h3>
                    <p className="text-xs text-gray-500 max-w-sm mx-auto">
                        {filter === "all" && categoryId === "all"
                            ? "Customer ratings and feedback on your completed repairs will appear here."
                            : "Try adjusting your selected filter or service category."}
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {items.map((item) => {
                        const isReplying = activeReplyOrderId === item.orderId;
                        const isSubmitting = submittingReplyId === item.orderId;

                        return (
                            <div
                                key={item.orderId}
                                className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-2xs space-y-4"
                            >
                                {/* Top Row: Customer Info + Service Pill */}
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    <div className="flex items-center gap-3.5">
                                        {item.customerPhotoUrl ? (
                                            <img
                                                src={item.customerPhotoUrl}
                                                alt={item.customerName}
                                                className="w-11 h-11 rounded-full object-cover border border-gray-200 shrink-0"
                                            />
                                        ) : (
                                            <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 font-bold text-sm flex items-center justify-center shrink-0">
                                                {getInitials(item.customerName)}
                                            </div>
                                        )}

                                        <div>
                                            <h3 className="text-sm font-bold text-gray-900">
                                                {item.customerName}
                                            </h3>
                                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                                <div className="flex items-center gap-0.5">
                                                    {[1, 2, 3, 4, 5].map((s) => (
                                                        <Star
                                                            key={s}
                                                            size={13}
                                                            className={
                                                                s <= item.rating
                                                                    ? "fill-amber-400 text-amber-400"
                                                                    : "fill-gray-200 text-gray-200"
                                                            }
                                                        />
                                                    ))}
                                                </div>
                                                <span className="text-xs text-gray-400">
                                                    • {formatRelativeTime(item.reviewedAt)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <span
                                        className={`text-[11px] font-bold px-3 py-1 rounded-full border self-start ${getBadgeTone(
                                            item.serviceTitle
                                        )}`}
                                    >
                                        {item.serviceTitle}
                                    </span>
                                </div>

                                {/* Customer Review Text */}
                                <p className="text-sm text-gray-700 leading-relaxed">
                                    {item.comment || "Customer left a rating without an additional comment."}
                                </p>

                                {/* Existing Provider Reply OR Inline Editor OR Reply Button */}
                                {isReplying ? (
                                    <div className="bg-indigo-50/60 border border-indigo-100 rounded-xl p-4 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                                                <CornerDownRight size={14} />
                                                {item.reply ? "Edit Your Response" : "Write a Public Response"}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={handleCancelReply}
                                                disabled={isSubmitting}
                                                className="text-gray-400 hover:text-gray-700 p-1 cursor-pointer"
                                                aria-label="Cancel reply"
                                            >
                                                <X size={15} />
                                            </button>
                                        </div>

                                        <textarea
                                            rows={3}
                                            value={replyDraft}
                                            onChange={(e) => setReplyDraft(e.target.value)}
                                            placeholder={`Thank ${item.customerName} for their feedback or address any concerns...`}
                                            className="w-full bg-white border border-indigo-200 rounded-xl p-3 text-xs sm:text-sm text-gray-800 outline-none focus:ring-2 focus:ring-indigo-200"
                                        />

                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={handleCancelReply}
                                                disabled={isSubmitting}
                                                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-white transition-colors cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => void handleSubmitReply(item.orderId)}
                                                disabled={isSubmitting}
                                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                                            >
                                                {isSubmitting ? (
                                                    <RefreshCw size={13} className="animate-spin" />
                                                ) : (
                                                    <Send size={13} />
                                                )}
                                                {item.reply ? "Update Reply" : "Publish Reply"}
                                            </button>
                                        </div>
                                    </div>
                                ) : item.reply?.message ? (
                                    <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-4 space-y-1.5">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-2 text-xs">
                                                <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                                                    <CornerDownRight size={14} className="text-indigo-600" />
                                                    Your Response
                                                </span>
                                                <span className="text-gray-400">
                                                    • {formatReplyTimestamp(item.reply.repliedAt)}
                                                    {item.reply.updatedAt ? " (edited)" : ""}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenReply(item)}
                                                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer shrink-0"
                                            >
                                                Edit Reply
                                            </button>
                                        </div>
                                        <p className="text-xs sm:text-sm text-gray-700 italic leading-relaxed">
                                            "{item.reply.message}"
                                        </p>
                                    </div>
                                ) : (
                                    <div>
                                        <button
                                            type="button"
                                            onClick={() => handleOpenReply(item)}
                                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                                        >
                                            Reply Now
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Pagination Footer */}
            {totalItems > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                    <span className="text-xs text-gray-500">
                        Showing {startEntry}-{endEntry} of {totalItems.toLocaleString()} reviews
                    </span>

                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            aria-label="Previous page"
                            className="w-8 h-8 rounded-lg border border-gray-200 bg-white flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                            <ChevronLeft size={14} />
                        </button>

                        {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                            .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                            .map((p, idx, arr) => {
                                const prev = arr[idx - 1];
                                const showEllipsis = prev && p - prev > 1;
                                return (
                                    <span key={p} className="flex items-center gap-1.5">
                                        {showEllipsis && (
                                            <span className="px-1 text-xs text-gray-400">...</span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setPage(p)}
                                            className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                                p === page
                                                    ? "bg-indigo-600 text-white"
                                                    : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
                                            }`}
                                        >
                                            {p}
                                        </button>
                                    </span>
                                );
                            })}

                        <button
                            type="button"
                            disabled={page >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            aria-label="Next page"
                            className="w-8 h-8 rounded-lg border border-gray-200 bg-white flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                            <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
