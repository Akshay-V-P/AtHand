import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
    Calendar as CalendarIcon,
    DollarSign,
    FileText,
    Inbox,
    Plus,
    PlusCircle,
    RefreshCw,
    Star,
    TrendingDown,
    TrendingUp,
    Wrench,
} from "lucide-react";
import { useAppSelector } from "@/hooks/storeHook";
import { useRealtimeEvents } from "@/shared/hooks/useRealtimeEvents";
import {
    providerServiceApi,
    type DashboardRange,
    type ProviderDashboardResponse,
} from "../api/providerServiceApi";

const getGreeting = (): string => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
};

const getInitials = (name?: string): string => {
    if (!name) return "CU";
    return name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");
};

const formatCurrency = (amount: number): string =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
    })}`;

const statusPillStyles = (progress: number): string => {
    if (progress >= 90) return "text-orange-700 bg-orange-100";
    if (progress >= 70) return "text-cyan-700 bg-cyan-100";
    if (progress >= 50) return "text-purple-700 bg-purple-100";
    return "text-emerald-700 bg-emerald-100";
};

export default function Dashboard() {
    const navigate = useNavigate();
    const user = useAppSelector((state) => state.auth.user);
    const provider = useAppSelector((state) => state.provider);

    const [range, setRange] = useState<DashboardRange>("week");
    const [dashboard, setDashboard] = useState<ProviderDashboardResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

    const fetchDashboard = useCallback(async (selectedRange: DashboardRange, silent = false) => {
        try {
            const res = await providerServiceApi.getDashboard(selectedRange);
            if (res.success && res.data) {
                setDashboard(res.data);
            }
        } catch (error: unknown) {
            if (!silent) {
                const errMsg =
                    (error as { response?: { data?: { message?: string } } })?.response?.data
                        ?.message || "Failed to load dashboard metrics";
                toast.error(errMsg);
            }
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        providerServiceApi
            .getDashboard(range)
            .then((res) => {
                if (!cancelled && res.success && res.data) {
                    setDashboard(res.data);
                }
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    const errMsg =
                        (error as { response?: { data?: { message?: string } } })?.response?.data
                            ?.message || "Failed to load dashboard metrics";
                    toast.error(errMsg);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [range]);

    useRealtimeEvents(
        ["service-request:sync", "quote:sync", "order:sync"],
        () => {
            void fetchDashboard(range, true);
        },
        () => {
            void fetchDashboard(range, true);
        }
    );

    const handleRangeChange = (nextRange: DashboardRange) => {
        if (nextRange === range) return;
        setLoading(true);
        setHoveredBarIdx(null);
        setRange(nextRange);
    };

    const displayName =
        dashboard?.provider.contactPerson ||
        provider.contactPerson ||
        dashboard?.provider.businessName ||
        provider.businessName ||
        user?.name ||
        "Partner";

    const kpis = dashboard?.kpis ?? {
        periodEarnings: 0,
        previousPeriodEarnings: 0,
        earningsGrowthPercent: null,
        walletBalance: 0,
        activeOrdersCount: 0,
        awaitingApprovalCount: 0,
        awaitingPaymentCount: 0,
        completedOrdersCount: 0,
        totalOrdersCount: 0,
        pendingRequestsCount: 0,
        quoteAcceptanceRate: 0,
        totalQuotesCount: 0,
        averageRating: 0,
        totalReviews: 0,
        todayAppointmentsCount: 0,
    };

    const earningsSeries = dashboard?.earningsSeries ?? [];
    const maxEarnings = Math.max(...earningsSeries.map((p) => p.earnings), 1);
    const peakIndex = earningsSeries.reduce(
        (bestIdx, item, idx, arr) =>
            item.earnings > (arr[bestIdx]?.earnings ?? 0) ? idx : bestIdx,
        0
    );

    const statusBreakdown = dashboard?.statusBreakdown ?? [];
    const totalStatusOrders = statusBreakdown.reduce((sum, s) => sum + s.count, 0);

    // Compute SVG donut segments using strokeDasharray on circumference 100
    const donutSegments = statusBreakdown.reduce<
        Array<{ key: string; label: string; count: number; color: string; dash: number; offset: number }>
    >((acc, slice) => {
        if (totalStatusOrders === 0 || slice.count === 0) return acc;
        const prevTotal = acc.reduce((sum, item) => sum + item.dash, 0);
        const dash = (slice.count / totalStatusOrders) * 100;
        acc.push({
            ...slice,
            dash,
            offset: -prevTotal,
        });
        return acc;
    }, []);

    const activeRepairs = dashboard?.activeRepairs ?? [];
    const upcomingAppointments = dashboard?.upcomingAppointments ?? [];
    const recentFeedback = dashboard?.recentFeedback ?? [];

    const rangeLabel =
        range === "day" ? "Last 7 Days" : range === "week" ? "Last 8 Weeks" : "Last 6 Months";

    return (
        <>
            <div className="max-w-7xl mx-auto p-6 sm:p-8 space-y-6">
                {/* Header section */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">
                            {getGreeting()}, {displayName}
                        </h1>
                        <p className="text-gray-500 text-sm">
                            You have {kpis.todayAppointmentsCount}{" "}
                            {kpis.todayAppointmentsCount === 1 ? "appointment" : "appointments"} today and{" "}
                            {kpis.pendingRequestsCount} pending{" "}
                            {kpis.pendingRequestsCount === 1 ? "request" : "requests"}.
                        </p>
                    </div>

                    <div className="flex items-center gap-3 self-start md:self-auto">
                        {loading && <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />}
                        <div className="flex bg-white border border-gray-200 rounded-lg p-1 shadow-2xs">
                            {(
                                [
                                    { id: "day", label: "Day" },
                                    { id: "week", label: "Week" },
                                    { id: "month", label: "Month" },
                                ] as const
                            ).map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    onClick={() => handleRangeChange(option.id)}
                                    className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                                        range === option.id
                                            ? "text-indigo-600 bg-indigo-50"
                                            : "text-gray-600 hover:bg-gray-50"
                                    }`}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Top KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {/* Period Earnings & Wallet */}
                    <div
                        onClick={() => navigate("/provider/dashboard/wallet")}
                        className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs hover:border-indigo-200 transition-colors cursor-pointer"
                    >
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                Earnings ({rangeLabel})
                            </span>
                            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                <DollarSign className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl font-extrabold text-gray-900">
                            {formatCurrency(kpis.periodEarnings)}
                        </div>
                        <div className="flex items-center justify-between mt-2 text-xs">
                            <span className="text-gray-500">
                                Wallet: <span className="font-semibold text-gray-700">{formatCurrency(kpis.walletBalance)}</span>
                            </span>
                            {kpis.earningsGrowthPercent !== null && (
                                <span
                                    className={`inline-flex items-center gap-0.5 font-semibold ${
                                        kpis.earningsGrowthPercent >= 0 ? "text-emerald-600" : "text-rose-600"
                                    }`}
                                >
                                    {kpis.earningsGrowthPercent >= 0 ? (
                                        <TrendingUp className="w-3.5 h-3.5" />
                                    ) : (
                                        <TrendingDown className="w-3.5 h-3.5" />
                                    )}
                                    {kpis.earningsGrowthPercent >= 0 ? "+" : ""}
                                    {kpis.earningsGrowthPercent}%
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Active Repairs */}
                    <div
                        onClick={() => navigate("/provider/dashboard/repairs")}
                        className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs hover:border-indigo-200 transition-colors cursor-pointer"
                    >
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                Active Repairs
                            </span>
                            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                <Wrench className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl font-extrabold text-gray-900">
                            {kpis.activeOrdersCount}
                        </div>
                        <p className="text-xs text-gray-500 mt-2">
                            {kpis.awaitingApprovalCount} awaiting approval • {kpis.awaitingPaymentCount} payment due
                        </p>
                    </div>

                    {/* Request Inbox & Quote Win Rate */}
                    <div
                        onClick={() => navigate("/provider/dashboard/requests")}
                        className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs hover:border-indigo-200 transition-colors cursor-pointer"
                    >
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                Pending Requests
                            </span>
                            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                                <Inbox className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl font-extrabold text-gray-900">
                            {kpis.pendingRequestsCount}
                        </div>
                        <p className="text-xs text-gray-500 mt-2">
                            Quote win rate:{" "}
                            <span className="font-semibold text-gray-700">{kpis.quoteAcceptanceRate}%</span>{" "}
                            ({kpis.totalQuotesCount} sent)
                        </p>
                    </div>

                    {/* Rating & Completed Jobs */}
                    <div
                        onClick={() => navigate("/provider/dashboard/reviews")}
                        className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs hover:border-indigo-200 transition-colors cursor-pointer"
                    >
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                Customer Rating
                            </span>
                            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center">
                                <Star className="w-4 h-4 fill-current" />
                            </div>
                        </div>
                        <div className="text-2xl font-extrabold text-gray-900 flex items-center gap-1.5">
                            {kpis.totalReviews > 0 ? kpis.averageRating.toFixed(1) : "New"}
                            <span className="text-xs font-medium text-gray-400">
                                ({kpis.totalReviews} {kpis.totalReviews === 1 ? "review" : "reviews"})
                            </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-2">
                            <span className="font-semibold text-gray-700">{kpis.completedOrdersCount}</span>{" "}
                            completed of {kpis.totalOrdersCount} orders
                        </p>
                    </div>
                </div>

                {/* Main Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column (takes 2 cols on large screens) */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Active Projects */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-2xs">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-lg font-semibold text-gray-900">Active Repairs</h2>
                                <Link
                                    to="/provider/dashboard/repairs"
                                    className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
                                >
                                    View all
                                </Link>
                            </div>

                            {activeRepairs.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/50 p-8 text-center">
                                    <Wrench className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                                    <p className="text-sm font-semibold text-gray-700">No active repairs right now</p>
                                    <p className="text-xs text-gray-500 mt-1">
                                        Review incoming requests in your inbox to send quotes and win new jobs.
                                    </p>
                                    <Link
                                        to="/provider/dashboard/requests"
                                        className="inline-flex mt-3 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-colors"
                                    >
                                        Browse Requests
                                    </Link>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {activeRepairs.map((repair) => (
                                        <div
                                            key={repair.id}
                                            onClick={() => navigate(`/provider/dashboard/repairs/${repair.id}`)}
                                            className="border border-gray-100 rounded-xl p-4 bg-gray-50/40 hover:bg-white hover:border-indigo-200 transition-all cursor-pointer"
                                        >
                                            <div className="flex justify-between items-start mb-3">
                                                <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center shrink-0">
                                                    <Wrench className="w-5 h-5 text-indigo-600" />
                                                </div>
                                                <span
                                                    className={`text-[10px] font-bold tracking-wide px-2.5 py-1 rounded-full uppercase ${statusPillStyles(
                                                        repair.progress
                                                    )}`}
                                                >
                                                    {repair.statusLabel}
                                                </span>
                                            </div>

                                            <h3 className="font-semibold text-sm text-gray-900 mb-1 leading-tight line-clamp-1">
                                                {repair.title}
                                            </h3>
                                            <p className="text-xs text-gray-500 mb-4 line-clamp-1">
                                                #{repair.orderNumber} • {repair.customerName}
                                            </p>

                                            <div className="w-full bg-gray-200 rounded-full h-1.5 mb-2 overflow-hidden">
                                                <div
                                                    className="bg-indigo-600 h-1.5 rounded-full transition-all duration-300"
                                                    style={{ width: `${repair.progress}%` }}
                                                />
                                            </div>
                                            <div className="flex justify-between text-xs font-medium">
                                                <span className="text-gray-500">{repair.progress}% Progress</span>
                                                <span className="text-gray-900 font-semibold">
                                                    {formatCurrency(repair.amount)}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Earnings & Orders Graph */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-2xs">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-6">
                                <div>
                                    <h2 className="text-lg font-semibold text-gray-900 mb-1">
                                        Earnings Overview ({rangeLabel})
                                    </h2>
                                    <p className="text-sm text-gray-500">
                                        Net provider earnings:{" "}
                                        <span className="font-semibold text-gray-900">
                                            {formatCurrency(kpis.periodEarnings)}
                                        </span>
                                    </p>
                                </div>

                                {kpis.earningsGrowthPercent !== null && (
                                    <span
                                        className={`font-semibold text-xs px-2.5 py-1 rounded-full inline-flex items-center gap-1 self-start ${
                                            kpis.earningsGrowthPercent >= 0
                                                ? "bg-emerald-50 text-emerald-700"
                                                : "bg-rose-50 text-rose-700"
                                        }`}
                                    >
                                        {kpis.earningsGrowthPercent >= 0 ? (
                                            <TrendingUp className="w-3.5 h-3.5" />
                                        ) : (
                                            <TrendingDown className="w-3.5 h-3.5" />
                                        )}
                                        {kpis.earningsGrowthPercent >= 0 ? "+" : ""}
                                        {kpis.earningsGrowthPercent}% vs previous period
                                    </span>
                                )}
                            </div>

                            {earningsSeries.length === 0 ? (
                                <div className="h-52 flex items-center justify-center text-xs text-gray-400">
                                    No earnings activity recorded yet.
                                </div>
                            ) : (
                                <div className="relative">
                                    <div className="h-52 flex items-end justify-between gap-2 sm:gap-4 pt-6 border-b border-gray-100">
                                        {earningsSeries.map((point, idx) => {
                                            const rawPercent =
                                                point.earnings > 0
                                                    ? Math.max(8, Math.round((point.earnings / maxEarnings) * 100))
                                                    : 4;
                                            const isPeak = point.earnings > 0 && idx === peakIndex;
                                            const isHovered = hoveredBarIdx === idx;

                                            return (
                                                <div
                                                    key={`${point.label}-${idx}`}
                                                    onMouseEnter={() => setHoveredBarIdx(idx)}
                                                    onMouseLeave={() => setHoveredBarIdx(null)}
                                                    className="relative flex-1 h-full flex flex-col items-center justify-end group"
                                                >
                                                    {isHovered && (
                                                        <div className="absolute -top-12 z-20 bg-gray-900 text-white text-[11px] rounded-lg px-2.5 py-1.5 shadow-md whitespace-nowrap pointer-events-none">
                                                            <div className="font-bold">{point.fullLabel}</div>
                                                            <div>
                                                                {formatCurrency(point.earnings)} • {point.ordersCount}{" "}
                                                                {point.ordersCount === 1 ? "order" : "orders"}
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="w-full max-w-[44px] flex-1 flex items-end justify-center">
                                                        <div
                                                            className={`w-full rounded-t-md transition-all duration-300 ${
                                                                isHovered
                                                                    ? "bg-indigo-700"
                                                                    : isPeak
                                                                    ? "bg-indigo-600"
                                                                    : point.earnings > 0
                                                                    ? "bg-indigo-200 hover:bg-indigo-400"
                                                                    : "bg-gray-100"
                                                            }`}
                                                            style={{ height: `${rawPercent}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="flex justify-between gap-2 sm:gap-4 pt-2.5">
                                        {earningsSeries.map((point, idx) => {
                                            const isPeak = point.earnings > 0 && idx === peakIndex;
                                            return (
                                                <div key={`${point.label}-lbl-${idx}`} className="flex-1 text-center">
                                                    <span
                                                        className={`text-[11px] ${
                                                            isPeak || hoveredBarIdx === idx
                                                                ? "text-indigo-600 font-bold"
                                                                : "text-gray-400 font-medium"
                                                        }`}
                                                    >
                                                        {point.label}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Column */}
                    <div className="space-y-6">
                        {/* Quick Actions */}
                        <div className="bg-slate-50/70 rounded-xl border border-gray-200 p-6 shadow-2xs">
                            <h2 className="text-xs font-bold text-gray-500 tracking-wider uppercase mb-4">
                                Quick Actions
                            </h2>
                            <div className="grid grid-cols-2 gap-3.5">
                                <button
                                    type="button"
                                    onClick={() => navigate("/provider/dashboard/requests")}
                                    className="flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-xl shadow-2xs hover:border-indigo-300 transition-all cursor-pointer"
                                >
                                    <FileText className="w-6 h-6 text-indigo-600 mb-2" />
                                    <span className="text-xs font-medium text-gray-700">Requests</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigate("/provider/dashboard/account")}
                                    className="flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-xl shadow-2xs hover:border-indigo-300 transition-all cursor-pointer"
                                >
                                    <CalendarIcon className="w-6 h-6 text-emerald-600 mb-2" />
                                    <span className="text-xs font-medium text-gray-700">Set Availability</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigate("/provider/dashboard/reviews")}
                                    className="flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-xl shadow-2xs hover:border-indigo-300 transition-all cursor-pointer"
                                >
                                    <Star className="w-6 h-6 text-amber-500 mb-2" />
                                    <span className="text-xs font-medium text-gray-700">Reviews</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigate("/provider/dashboard/services/new")}
                                    className="flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-xl shadow-2xs hover:border-indigo-300 transition-all cursor-pointer"
                                >
                                    <PlusCircle className="w-6 h-6 text-gray-600 mb-2" />
                                    <span className="text-xs font-medium text-gray-700">Add Service</span>
                                </button>
                            </div>
                        </div>

                        {/* Order Status Donut Breakdown */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-2xs">
                            <h2 className="text-base font-semibold text-gray-900 mb-4">
                                Order Status Breakdown
                            </h2>

                            <div className="flex items-center gap-5">
                                <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                                    <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                                        <circle
                                            cx="18"
                                            cy="18"
                                            r="15.9155"
                                            fill="none"
                                            stroke="#F1F5F9"
                                            strokeWidth="4.2"
                                        />
                                        {donutSegments.map((seg) => (
                                            <circle
                                                key={seg.key}
                                                cx="18"
                                                cy="18"
                                                r="15.9155"
                                                fill="none"
                                                stroke={seg.color}
                                                strokeWidth="4.2"
                                                strokeDasharray={`${seg.dash} ${100 - seg.dash}`}
                                                strokeDashoffset={seg.offset}
                                            />
                                        ))}
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                                        <span className="text-lg font-extrabold text-gray-900 leading-none">
                                            {totalStatusOrders}
                                        </span>
                                        <span className="text-[10px] text-gray-400 font-medium mt-0.5">
                                            Orders
                                        </span>
                                    </div>
                                </div>

                                <div className="flex-1 space-y-2">
                                    {statusBreakdown.map((slice) => (
                                        <div
                                            key={slice.key}
                                            className="flex items-center justify-between text-xs"
                                        >
                                            <span className="flex items-center gap-2 text-gray-600">
                                                <span
                                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                                    style={{ backgroundColor: slice.color }}
                                                />
                                                {slice.label}
                                            </span>
                                            <span className="font-bold text-gray-900">{slice.count}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Upcoming Appointments */}
                        <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
                            <div className="p-5 border-b border-gray-100 flex justify-between items-center">
                                <h2 className="text-base font-semibold text-gray-900">Upcoming</h2>
                                <Link
                                    to="/provider/dashboard/repairs"
                                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                                >
                                    View schedule
                                </Link>
                            </div>

                            {upcomingAppointments.length === 0 ? (
                                <div className="p-6 text-center text-xs text-gray-400">
                                    No upcoming scheduled appointments.
                                </div>
                            ) : (
                                <div className="p-2 divide-y divide-gray-50">
                                    {upcomingAppointments.map((appt) => {
                                        const date = new Date(appt.scheduledDate);
                                        const month = date.toLocaleDateString("en-US", { month: "short" });
                                        const day = date.getDate();

                                        return (
                                            <div
                                                key={appt.id}
                                                onClick={() => navigate(`/provider/dashboard/repairs/${appt.id}`)}
                                                className="flex gap-3.5 p-3 hover:bg-gray-50 rounded-lg transition-colors cursor-pointer"
                                            >
                                                <div className="w-11 h-11 bg-indigo-50 rounded-xl flex flex-col items-center justify-center shrink-0">
                                                    <span className="text-[10px] font-bold text-indigo-600 uppercase">
                                                        {month}
                                                    </span>
                                                    <span className="text-base font-bold text-indigo-900 leading-none">
                                                        {day}
                                                    </span>
                                                </div>
                                                <div className="min-w-0">
                                                    <h4 className="text-xs sm:text-sm font-semibold text-gray-900 mb-0.5 truncate">
                                                        {appt.title}: {appt.customerName}
                                                    </h4>
                                                    <p className="text-xs text-gray-500 truncate">
                                                        {appt.timeSlot} — {appt.serviceMode}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Recent Client Feedback */}
                <div className="pb-12">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-semibold text-gray-900">Recent Client Feedback</h2>
                        <Link
                            to="/provider/dashboard/reviews"
                            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
                        >
                            Manage all reviews
                        </Link>
                    </div>

                    {recentFeedback.length === 0 ? (
                        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-sm text-gray-500">
                            No customer reviews yet. Completed orders with ratings will appear here.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {recentFeedback.map((fb) => (
                                <div
                                    key={fb.orderId}
                                    onClick={() => navigate("/provider/dashboard/reviews")}
                                    className="bg-white border border-gray-200 rounded-xl p-6 shadow-2xs relative overflow-hidden hover:border-indigo-200 transition-colors cursor-pointer"
                                >
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50/50 rounded-bl-full -z-0" />
                                    <div className="relative z-10">
                                        <div className="flex items-center justify-between gap-2 mb-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm shrink-0">
                                                    {getInitials(fb.customerName)}
                                                </div>
                                                <div className="min-w-0">
                                                    <h4 className="text-sm font-semibold text-gray-900 truncate">
                                                        {fb.customerName}
                                                    </h4>
                                                    <div className="flex text-emerald-500">
                                                        {Array.from({ length: 5 }, (_, i) => (
                                                            <Star
                                                                key={i}
                                                                className={`w-3 h-3 fill-current ${
                                                                    i < fb.rating ? "text-emerald-500" : "text-gray-200"
                                                                }`}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                            {!fb.hasReply && (
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100 shrink-0">
                                                    Unreplied
                                                </span>
                                            )}
                                        </div>

                                        <p className="text-xs font-semibold text-indigo-600 mb-1.5 truncate">
                                            {fb.serviceTitle}
                                        </p>
                                        <p className="text-sm text-gray-600 italic leading-relaxed line-clamp-3">
                                            "{fb.comment || "Rated your service positively."}"
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <button
                type="button"
                onClick={() => navigate("/provider/dashboard/services/new")}
                title="Add new service"
                aria-label="Add new service"
                className="fixed bottom-8 right-8 w-14 h-14 bg-indigo-600 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-indigo-700 transition-colors z-30 cursor-pointer"
            >
                <Plus className="w-6 h-6" />
            </button>
        </>
    );
}
