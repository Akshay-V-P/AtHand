import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
    ArrowUpRight,
    Bell,
    Briefcase,
    Calendar,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    Users,
    Wallet,
} from "lucide-react";
import Badge from "@/features/admin/components/Badge";
import StatCard from "@/features/admin/components/StatCard";
import { adminServices } from "@/features/admin/services/adminServices";
import type { FinancePeriod } from "@/features/admin/types/finance";
import type {
    AdminDashboardData,
    AdminDashboardRevenuePoint,
    RevenueChartGranularity,
} from "@/features/admin/types/dashboard";
import { getFinancePeriodRange } from "@/features/admin/utils/financePeriod";

const PERIOD_OPTIONS: Array<{ value: FinancePeriod; label: string }> = [
    { value: "ALL", label: "All Time" },
    { value: "WEEK", label: "Week" },
    { value: "MONTH", label: "Month" },
    { value: "YEAR", label: "Year" },
];

const formatCurrency = (amount: number): string =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
    })}`;

const formatAxisCurrency = (amount: number): string => {
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
    if (amount >= 1000) return `₹${Math.round(amount / 1000)}k`;
    return `₹${Math.round(amount)}`;
};

const formatTimestamp = (isoDate: string): string => {
    try {
        return new Intl.DateTimeFormat("en-IN", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
        }).format(new Date(isoDate));
    } catch {
        return isoDate;
    }
};

const getErrorMessage = (error: unknown, fallback: string): string =>
    (error as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;

export default function Dashboard() {
    const navigate = useNavigate();
    const [period, setPeriod] = useState<FinancePeriod>("MONTH");
    const [periodOffset, setPeriodOffset] = useState(0);
    const [granularity, setGranularity] = useState<RevenueChartGranularity>("monthly");
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

    const periodRange = useMemo(
        () => getFinancePeriodRange(period, periodOffset),
        [period, periodOffset]
    );

    const dashboardQuery = useQuery<AdminDashboardData>({
        queryKey: [
            "admin-dashboard",
            period,
            granularity,
            periodRange.startDate ?? null,
            periodRange.endDate ?? null,
        ],
        queryFn: async () => {
            const res = await adminServices.getDashboard({
                period,
                granularity,
                startDate: periodRange.startDate,
                endDate: periodRange.endDate,
            });
            return res.data.data;
        },
        placeholderData: keepPreviousData,
    });

    useEffect(() => {
        if (dashboardQuery.error) {
            toast.error(getErrorMessage(dashboardQuery.error, "Failed to load dashboard overview"));
        }
    }, [dashboardQuery.error]);

    const data = dashboardQuery.data;
    const isInitialLoading = dashboardQuery.isLoading && !data;

    const kpis = data?.kpis;
    const revenueSeries: AdminDashboardRevenuePoint[] = useMemo(
        () => data?.revenueSeries ?? [],
        [data?.revenueSeries]
    );

    const maxRevenue = useMemo(() => {
        const peak = revenueSeries.reduce(
            (max, point) => Math.max(max, point.grossRevenue),
            0
        );
        return peak > 0 ? peak : 1000;
    }, [revenueSeries]);

    const chartPoints = useMemo(() => {
        if (revenueSeries.length === 0) return [];
        const width = 100;
        const topPad = 6;
        const bottomY = 46;
        const usableHeight = bottomY - topPad;
        const count = revenueSeries.length;

        return revenueSeries.map((point, index) => {
            const x = count === 1 ? width / 2 : (index / (count - 1)) * width;
            const ratio = Math.min(1, Math.max(0, point.grossRevenue / maxRevenue));
            const y = bottomY - ratio * usableHeight;
            return { x, y, point };
        });
    }, [revenueSeries, maxRevenue]);

    const linePath = useMemo(() => {
        if (chartPoints.length === 0) return "";
        return chartPoints
            .map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt.x.toFixed(2)},${pt.y.toFixed(2)}`)
            .join(" ");
    }, [chartPoints]);

    const areaPath = useMemo(() => {
        if (chartPoints.length === 0) return "";
        const last = chartPoints[chartPoints.length - 1];
        const first = chartPoints[0];
        return `${linePath} L${last.x.toFixed(2)},46 L${first.x.toFixed(2)},46 Z`;
    }, [chartPoints, linePath]);

    const categorySlices = useMemo(() => {
        const items = data?.categoriesBreakdown?.items ?? [];
        const total = data?.categoriesBreakdown?.totalCategorizedServices ?? 0;
        if (total <= 0) return [];

        let cumulativePct = 0;
        return items.map((item) => {
            const pct = (item.serviceCount / total) * 100;
            const slice = {
                ...item,
                dashArray: `${pct.toFixed(2)} ${Math.max(0, 100 - pct).toFixed(2)}`,
                dashOffset: -cumulativePct,
            };
            cumulativePct += pct;
            return slice;
        });
    }, [data?.categoriesBreakdown]);

    const revenueTrendText = (() => {
        if (!kpis) return "--";
        if (kpis.revenueTrendPercent === null) return "All Time";
        const prefix = kpis.revenueTrendPercent > 0 ? "+" : "";
        return `${prefix}${kpis.revenueTrendPercent}%`;
    })();

    const revenueTrendType = (() => {
        if (!kpis || kpis.revenueTrendPercent === null) return "neutral";
        if (kpis.revenueTrendPercent > 0) return "positive";
        if (kpis.revenueTrendPercent < 0) return "negative";
        return "neutral";
    })();

    const verifiedPercentage =
        kpis && kpis.totalUsersCount > 0
            ? Math.round((kpis.verifiedUsersCount / kpis.totalUsersCount) * 100)
            : 0;

    return (
        <main className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto max-h-screen p-8">
                {/* Page Header & Period Filter */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
                    <div>
                        <h2 className="text-3xl font-bold text-gray-900">Dashboard Overview</h2>
                        <p className="text-sm text-gray-500 mt-1">
                            Real-time health metrics of the platform ecosystem.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex bg-gray-100 p-1 rounded-lg border border-gray-200">
                            {PERIOD_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => {
                                        setPeriod(opt.value);
                                        setPeriodOffset(0);
                                    }}
                                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                                        period === opt.value
                                            ? "bg-white text-blue-600 shadow-xs"
                                            : "text-gray-600 hover:text-gray-900"
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-medium text-gray-700 gap-1">
                            {period !== "ALL" && (
                                <button
                                    type="button"
                                    aria-label="Previous period"
                                    onClick={() => setPeriodOffset((prev) => prev - 1)}
                                    className="p-0.5 rounded hover:bg-gray-100 text-gray-500 cursor-pointer"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                            )}
                            <Calendar className="w-3.5 h-3.5 text-gray-500 mx-1" />
                            <span className="px-1">{periodRange.label}</span>
                            {period !== "ALL" && (
                                <button
                                    type="button"
                                    aria-label="Next period"
                                    disabled={periodOffset >= 0}
                                    onClick={() => setPeriodOffset((prev) => Math.min(0, prev + 1))}
                                    className="p-0.5 rounded hover:bg-gray-100 text-gray-500 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => void dashboardQuery.refetch()}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                        >
                            <RefreshCw
                                className={`w-3.5 h-3.5 ${dashboardQuery.isFetching ? "animate-spin" : ""}`}
                            />
                            Refresh
                        </button>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                    <StatCard
                        title="Total Revenue"
                        value={
                            isInitialLoading ? "₹--" : formatCurrency(kpis?.totalGrossRevenue ?? 0)
                        }
                        subtitle={
                            isInitialLoading
                                ? "Loading ledger metrics..."
                                : `Commission: ${formatCurrency(kpis?.totalCommissionRevenue ?? 0)} · ${kpis?.settledOrdersCount ?? 0} settled`
                        }
                        trend={revenueTrendText}
                        trendType={revenueTrendType}
                        iconBg="bg-blue-100 text-blue-600"
                        icon={<Wallet className="w-5 h-5" />}
                        onClick={() => navigate("/admin/transactions")}
                    />
                    <StatCard
                        title="Active Providers"
                        value={
                            isInitialLoading
                                ? "--"
                                : (kpis?.activeProvidersCount ?? 0).toLocaleString("en-IN")
                        }
                        subtitle={
                            isInitialLoading
                                ? "Loading providers..."
                                : `Top Hub: ${kpis?.topProviderLocation || "All Regions"}`
                        }
                        trend={
                            isInitialLoading
                                ? "--"
                                : `Total: ${(kpis?.totalProvidersCount ?? 0).toLocaleString("en-IN")}`
                        }
                        trendType="neutral"
                        iconBg="bg-indigo-100 text-indigo-600"
                        icon={<Briefcase className="w-5 h-5" />}
                        onClick={() => navigate("/admin/provider-management")}
                    />
                    <StatCard
                        title="Active Users"
                        value={
                            isInitialLoading
                                ? "--"
                                : (kpis?.activeUsersCount ?? 0).toLocaleString("en-IN")
                        }
                        subtitle={
                            isInitialLoading
                                ? "Loading users..."
                                : `Verified: ${(kpis?.verifiedUsersCount ?? 0).toLocaleString("en-IN")} of ${(kpis?.totalUsersCount ?? 0).toLocaleString("en-IN")}`
                        }
                        trend={isInitialLoading ? "--" : `${verifiedPercentage}% Verified`}
                        trendType="positive"
                        iconBg="bg-purple-100 text-purple-600"
                        icon={<Users className="w-5 h-5" />}
                        onClick={() => navigate("/admin/user-management")}
                    />
                    <StatCard
                        title="Pending Approvals"
                        value={
                            isInitialLoading
                                ? "--"
                                : (kpis?.pendingApprovalsCount ?? 0).toLocaleString("en-IN")
                        }
                        subtitle={
                            isInitialLoading
                                ? "Checking applications..."
                                : (kpis?.pendingApprovalsCount ?? 0) > 0
                                  ? "Providers awaiting document review"
                                  : "No applications queued"
                        }
                        trend={
                            isInitialLoading
                                ? "--"
                                : (kpis?.pendingApprovalsCount ?? 0) > 0
                                  ? "Needs Review"
                                  : "All Clear"
                        }
                        trendType={
                            (kpis?.pendingApprovalsCount ?? 0) > 0 ? "urgent" : "positive"
                        }
                        iconBg="bg-red-100 text-red-600"
                        icon={<Bell className="w-5 h-5" />}
                        onClick={() => navigate("/admin/provider-management")}
                    />
                </div>

                {/* Charts Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                    {/* Revenue over Time */}
                    <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm lg:col-span-2 flex flex-col justify-between">
                        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">Revenue over Time</h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {granularity === "monthly"
                                        ? "Last 6 months settled gross revenue & platform commission"
                                        : "Last 8 weeks settled gross revenue & platform commission"}
                                </p>
                            </div>
                            <div className="flex space-x-2 bg-gray-100 p-1 rounded-lg">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setGranularity("monthly");
                                        setHoveredIdx(null);
                                    }}
                                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                                        granularity === "monthly"
                                            ? "bg-blue-600 text-white shadow-xs"
                                            : "text-gray-600 hover:text-gray-900"
                                    }`}
                                >
                                    Monthly
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setGranularity("weekly");
                                        setHoveredIdx(null);
                                    }}
                                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                                        granularity === "weekly"
                                            ? "bg-blue-600 text-white shadow-xs"
                                            : "text-gray-600 hover:text-gray-900"
                                    }`}
                                >
                                    Weekly
                                </button>
                            </div>
                        </div>

                        <div className="h-64 relative flex items-end pb-6 pl-12">
                            {/* Grid Lines */}
                            <div className="absolute inset-0 bottom-6 flex flex-col justify-between pointer-events-none">
                                {[1, 2 / 3, 1 / 3, 0].map((factor, idx) => (
                                    <div
                                        key={idx}
                                        className={`w-full border-b border-gray-100 relative ${
                                            factor > 0 ? "flex-1" : ""
                                        }`}
                                    >
                                        <span className="absolute -top-2 left-0 text-[10px] text-gray-400">
                                            {formatAxisCurrency(maxRevenue * factor)}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            {chartPoints.length > 0 ? (
                                <div className="relative w-full h-full">
                                    <svg
                                        className="w-full h-full overflow-visible"
                                        preserveAspectRatio="none"
                                        viewBox="0 0 100 50"
                                    >
                                        <defs>
                                            <linearGradient
                                                id="adminRevenueGradient"
                                                x1="0"
                                                y1="0"
                                                x2="0"
                                                y2="1"
                                            >
                                                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                                                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.01" />
                                            </linearGradient>
                                        </defs>
                                        <path d={areaPath} fill="url(#adminRevenueGradient)" />
                                        <path
                                            d={linePath}
                                            fill="none"
                                            stroke="#2563eb"
                                            strokeWidth="1.6"
                                            strokeLinejoin="round"
                                            strokeLinecap="round"
                                            vectorEffect="non-scaling-stroke"
                                        />
                                    </svg>

                                    {/* Interactive hover points */}
                                    <div className="absolute inset-0 flex justify-between items-stretch">
                                        {chartPoints.map((pt, idx) => {
                                            const isHovered = hoveredIdx === idx;
                                            return (
                                                <div
                                                    key={pt.point.label}
                                                    onMouseEnter={() => setHoveredIdx(idx)}
                                                    onMouseLeave={() => setHoveredIdx(null)}
                                                    className="relative flex-1 flex items-end justify-center cursor-pointer"
                                                >
                                                    {isHovered && (
                                                        <div className="absolute top-2 z-20 bg-gray-900 text-white text-[11px] rounded-lg px-2.5 py-1.5 shadow-lg whitespace-nowrap pointer-events-none">
                                                            <div className="font-semibold text-gray-200 mb-0.5">
                                                                {pt.point.fullLabel}
                                                            </div>
                                                            <div>
                                                                Gross:{" "}
                                                                <span className="font-bold">
                                                                    {formatCurrency(pt.point.grossRevenue)}
                                                                </span>
                                                            </div>
                                                            <div className="text-blue-300">
                                                                Commission:{" "}
                                                                {formatCurrency(pt.point.commissionRevenue)} (
                                                                {pt.point.ordersCount})
                                                            </div>
                                                        </div>
                                                    )}
                                                    <div
                                                        style={{
                                                            bottom: `${((46 - pt.y) / 50) * 100}%`,
                                                        }}
                                                        className={`absolute w-2.5 h-2.5 rounded-full border-2 border-white transition-transform ${
                                                            isHovered
                                                                ? "bg-blue-700 scale-125"
                                                                : "bg-blue-600"
                                                        }`}
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="absolute -bottom-6 w-full flex justify-between text-[10px] text-gray-500 font-medium px-1">
                                        {revenueSeries.map((point) => (
                                            <span key={point.label} className="truncate">
                                                {point.label}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                                    {isInitialLoading ? "Loading chart..." : "No settled ledger revenue yet"}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Service Categories Donut */}
                    <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col items-center">
                        <div className="w-full flex items-center justify-between mb-6">
                            <h3 className="text-lg font-bold text-gray-900">Service Categories</h3>
                            <button
                                type="button"
                                onClick={() => navigate("/admin/service-categories/category")}
                                className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                            >
                                Manage
                            </button>
                        </div>

                        <div className="relative w-40 h-40 flex items-center justify-center">
                            <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                                <circle
                                    cx="18"
                                    cy="18"
                                    r="15.9155"
                                    fill="none"
                                    stroke="#e5e7eb"
                                    strokeWidth="4"
                                />
                                {categorySlices.map((slice) => (
                                    <circle
                                        key={slice.categoryId}
                                        cx="18"
                                        cy="18"
                                        r="15.9155"
                                        fill="none"
                                        stroke={slice.color}
                                        strokeWidth="4"
                                        strokeDasharray={slice.dashArray}
                                        strokeDashoffset={slice.dashOffset}
                                    />
                                ))}
                            </svg>
                            <div className="absolute text-center">
                                <span className="block text-3xl font-bold text-gray-900">
                                    {data?.categoriesBreakdown?.totalActiveCategories ?? 0}
                                </span>
                                <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">
                                    Total Types
                                </span>
                            </div>
                        </div>

                        <div className="w-full mt-8 space-y-3">
                            {(data?.categoriesBreakdown?.items ?? []).length === 0 ? (
                                <p className="text-xs text-gray-400 text-center">
                                    {isInitialLoading
                                        ? "Loading categories..."
                                        : "No active categories found."}
                                </p>
                            ) : (
                                (data?.categoriesBreakdown?.items ?? []).map((item) => (
                                    <div
                                        key={item.categoryId}
                                        className="flex justify-between items-center text-sm"
                                    >
                                        <div className="flex items-center text-gray-700 min-w-0">
                                            <span
                                                className="w-3 h-3 rounded-full mr-2 shrink-0"
                                                style={{ backgroundColor: item.color }}
                                            />
                                            <span className="truncate">{item.name}</span>
                                        </div>
                                        <span className="font-semibold text-gray-900 shrink-0 ml-2">
                                            {item.percentage}%{" "}
                                            <span className="text-xs font-normal text-gray-400">
                                                ({item.serviceCount})
                                            </span>
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                {/* Recent Activity Table */}
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-5 border-b border-gray-200 flex justify-between items-center bg-white">
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">Recent Activity</h3>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Latest provider onboarding, order updates, and ledger settlements.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate("/admin/transactions")}
                            className="text-sm font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                        >
                            View Ledger
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-200 font-semibold">
                                <tr>
                                    <th className="px-6 py-4">Action Details</th>
                                    <th className="px-6 py-4">Entity</th>
                                    <th className="px-6 py-4">Location / Scope</th>
                                    <th className="px-6 py-4">Timestamp</th>
                                    <th className="px-6 py-4">Status</th>
                                    <th className="px-6 py-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {isInitialLoading ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                                            Loading recent platform activity...
                                        </td>
                                    </tr>
                                ) : (data?.recentActivity ?? []).length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                                            No recent platform activity recorded yet.
                                        </td>
                                    </tr>
                                ) : (
                                    (data?.recentActivity ?? []).map((item) => (
                                        <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 text-gray-900 font-medium">
                                                {item.actionDetails}
                                            </td>
                                            <td className="px-6 py-4">
                                                <Badge text={item.entity} type={item.entity} />
                                            </td>
                                            <td className="px-6 py-4 text-gray-500">{item.location}</td>
                                            <td className="px-6 py-4 text-gray-500">
                                                {formatTimestamp(item.timestamp)}
                                            </td>
                                            <td className="px-6 py-4">
                                                <Badge text={item.status} type={item.statusType} />
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => navigate(item.targetRoute)}
                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                                                >
                                                    Open
                                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </main>
    );
}
