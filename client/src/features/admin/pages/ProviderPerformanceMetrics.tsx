import { useEffect, useMemo, useState } from "react";
import { useLocation, useOutletContext } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import {
    AlertCircle,
    CheckCircle2,
    Clock,
    Download,
    RefreshCw,
    Star,
    TrendingDown,
    TrendingUp,
    Wallet,
} from "lucide-react";
import type { ProviderDetails } from "@/shared/types/IProviderDetails";
import { adminServices } from "../services/adminServices";
import type {
    ProviderMetricsPeriod,
    ProviderPerformanceMetricsData,
} from "../types/providerMetrics";

const PERIOD_OPTIONS: Array<{ value: ProviderMetricsPeriod; label: string }> = [
    { value: "7d", label: "7 Days" },
    { value: "30d", label: "30 Days" },
    { value: "90d", label: "Quarter" },
];

const formatCurrencyParts = (amount: number): { whole: string; fraction: string } => {
    const fixed = Number(amount || 0).toFixed(2);
    const [intPart, decPart] = fixed.split(".");
    return {
        whole: `₹${Number(intPart).toLocaleString("en-IN")}`,
        fraction: `.${decPart}`,
    };
};

const formatCurrency = (amount: number): string =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const formatResponseDuration = (
    minutes: number | null
): { value: string; unit: string } => {
    if (minutes === null) return { value: "N/A", unit: "" };
    if (minutes < 60) {
        return { value: String(minutes), unit: minutes === 1 ? "min" : "mins" };
    }
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0
        ? { value: `${hours}h ${mins}m`, unit: "" }
        : { value: `${hours}`, unit: hours === 1 ? "hr" : "hrs" };
};

const getErrorMessage = (error: unknown, fallback: string): string => {
    if (axios.isAxiosError(error)) {
        const message = (error.response?.data as { message?: string } | undefined)
            ?.message;
        if (message) return message;
    }
    return fallback;
};

const csvEscape = (value: string | number | null | undefined): string => {
    const str = value === null || value === undefined ? "" : String(value);
    if (/[",\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
};

const ProviderPerformanceMetrics = () => {
    const location = useLocation();
    const { provider } = useOutletContext<{ provider: ProviderDetails | null }>();
    const idFromQuery = new URLSearchParams(location.search).get("id");
    const targetProviderId = provider?.id || idFromQuery;

    const [period, setPeriod] = useState<ProviderMetricsPeriod>("7d");
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

    const metricsQuery = useQuery<ProviderPerformanceMetricsData>({
        queryKey: ["admin-provider-metrics", targetProviderId, period],
        queryFn: async () => {
            const response = await adminServices.getProviderMetrics(
                targetProviderId!,
                period
            );
            return response.data.data;
        },
        enabled: Boolean(targetProviderId),
        placeholderData: keepPreviousData,
    });

    useEffect(() => {
        if (metricsQuery.error) {
            toast.error(
                getErrorMessage(
                    metricsQuery.error,
                    "Failed to load provider performance metrics"
                )
            );
        }
    }, [metricsQuery.error]);

    const data = metricsQuery.data;
    const isInitialLoading = metricsQuery.isLoading && !data;

    const trend = useMemo(() => data?.trend ?? [], [data?.trend]);

    const maxEarnings = useMemo(() => {
        if (trend.length === 0) return 1;
        const max = trend.reduce((acc, item) => Math.max(acc, item.earnings), 0);
        return max > 0 ? max : 1;
    }, [trend]);

    const maxCompleted = useMemo(() => {
        if (trend.length === 0) return 1;
        const max = trend.reduce(
            (acc, item) => Math.max(acc, item.completedOrders),
            0
        );
        return max > 0 ? max : 1;
    }, [trend]);

    const hasChartActivity = useMemo(() => {
        return trend.some(
            (point) => point.earnings > 0 || point.completedOrders > 0
        );
    }, [trend]);

    const handleExportCsv = () => {
        if (!data) return;

        const periodLabel =
            PERIOD_OPTIONS.find((opt) => opt.value === period)?.label || period;

        const rows: string[] = [
            ["Provider Name", data.businessName].map(csvEscape).join(","),
            ["Provider ID", data.providerId].map(csvEscape).join(","),
            ["Period", periodLabel].map(csvEscape).join(","),
            [
                "Range",
                `${new Date(data.range.startDate).toLocaleDateString("en-IN")} to ${new Date(data.range.endDate).toLocaleDateString("en-IN")}`,
            ]
                .map(csvEscape)
                .join(","),
            "",
            ["Metric", "Value"].map(csvEscape).join(","),
            ["Total Net Earnings (INR)", data.earnings.totalEarnings].map(csvEscape).join(","),
            ["Gross Volume (INR)", data.earnings.grossVolume].map(csvEscape).join(","),
            ["Platform Commission (INR)", data.earnings.commissionPaid].map(csvEscape).join(","),
            ["Refunded Amount (INR)", data.earnings.refundedAmount].map(csvEscape).join(","),
            [
                "Completion Rate (%)",
                data.completion.completionRate !== null
                    ? data.completion.completionRate
                    : "N/A",
            ]
                .map(csvEscape)
                .join(","),
            ["Completed Orders", data.completion.completedOrders].map(csvEscape).join(","),
            ["Active Orders", data.completion.activeOrders].map(csvEscape).join(","),
            ["Cancelled / Closed Orders", data.completion.cancelledOrders]
                .map(csvEscape)
                .join(","),
            ["Overall Average Rating", data.rating.overallAverageRating]
                .map(csvEscape)
                .join(","),
            ["Overall Total Reviews", data.rating.overallTotalReviews]
                .map(csvEscape)
                .join(","),
            [
                "Avg Quote Response Time (mins)",
                data.responseTime.avgResponseMinutes !== null
                    ? data.responseTime.avgResponseMinutes
                    : "N/A",
            ]
                .map(csvEscape)
                .join(","),
            "",
            [
                "Bucket",
                "Date Range",
                "Net Earnings (INR)",
                "Gross Volume (INR)",
                "Completed Orders",
                "Created Orders",
            ]
                .map(csvEscape)
                .join(","),
            ...data.trend.map((pt) =>
                [
                    pt.label,
                    pt.fullLabel,
                    pt.earnings,
                    pt.grossVolume,
                    pt.completedOrders,
                    pt.totalOrders,
                ]
                    .map(csvEscape)
                    .join(",")
            ),
        ];

        const blob = new Blob([rows.join("\n")], {
            type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const safeName = (data.businessName || "provider")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
        link.href = url;
        link.setAttribute("download", `provider-metrics-${safeName}-${period}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.success("Performance report exported");
    };

    if (!targetProviderId) {
        return (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
                Select a provider to inspect performance metrics.
            </div>
        );
    }

    if (metricsQuery.isError && !data) {
        return (
            <div className="bg-white rounded-xl border border-red-200 p-8 text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
                <p className="text-sm font-semibold text-gray-900">
                    Unable to load performance metrics
                </p>
                <p className="text-xs text-gray-500">
                    {getErrorMessage(
                        metricsQuery.error,
                        "Please try again in a moment."
                    )}
                </p>
                <button
                    type="button"
                    onClick={() => void metricsQuery.refetch()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-900 hover:bg-black text-white text-xs font-semibold cursor-pointer"
                >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                </button>
            </div>
        );
    }

    const earningsParts = formatCurrencyParts(data?.earnings.totalEarnings ?? 0);
    const earningsTrend = data?.earnings.trendPercent ?? null;
    const completionRate = data?.completion.completionRate ?? null;
    const completionDelta = data?.completion.trendDeltaPercent ?? null;
    const overallRating = data?.rating.overallAverageRating ?? 0;
    const overallReviews = data?.rating.overallTotalReviews ?? 0;
    const filledStarsCount =
        overallReviews > 0 ? Math.round(overallRating) : 0;
    const responseDisplay = formatResponseDuration(
        data?.responseTime.avgResponseMinutes ?? null
    );
    const responseDelta = data?.responseTime.deltaMinutes ?? null;

    return (
        <div className="flex flex-col font-sans">
            {/* Controls: Time Filter & Export */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div className="flex items-center gap-3">
                    <div className="flex bg-gray-200/70 p-1 rounded-lg">
                        {PERIOD_OPTIONS.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                    setHoveredIdx(null);
                                    setPeriod(opt.value);
                                }}
                                className={`px-5 py-2 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                                    period === opt.value
                                        ? "bg-white text-gray-900 shadow-sm"
                                        : "text-gray-600 hover:text-gray-900"
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                    {metricsQuery.isFetching && !isInitialLoading && (
                        <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
                    )}
                </div>

                <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={!data || isInitialLoading}
                    className="flex items-center gap-2 bg-[#0057d9] hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm cursor-pointer"
                >
                    <Download className="w-4 h-4" />
                    Export Report
                </button>
            </div>

            {/* Metrics Cards Grid */}
            {isInitialLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
                    {Array.from({ length: 4 }).map((_, idx) => (
                        <div
                            key={idx}
                            className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm h-44 animate-pulse space-y-4"
                        >
                            <div className="flex justify-between">
                                <div className="w-10 h-10 rounded-full bg-gray-200" />
                                <div className="w-16 h-6 rounded-full bg-gray-100" />
                            </div>
                            <div className="h-3 w-24 bg-gray-200 rounded" />
                            <div className="h-8 w-32 bg-gray-200 rounded" />
                        </div>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
                    {/* Total Earnings */}
                    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex flex-col">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                                <Wallet className="w-5 h-5" />
                            </div>
                            {earningsTrend !== null ? (
                                <span
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${
                                        earningsTrend >= 0
                                            ? "bg-green-50 text-green-700"
                                            : "bg-red-50 text-red-700"
                                    }`}
                                >
                                    {earningsTrend >= 0 ? (
                                        <TrendingUp className="w-3 h-3" />
                                    ) : (
                                        <TrendingDown className="w-3 h-3" />
                                    )}
                                    {earningsTrend > 0
                                        ? `+${earningsTrend}%`
                                        : `${earningsTrend}%`}
                                </span>
                            ) : (
                                <span className="inline-flex items-center bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs font-semibold">
                                    No prior data
                                </span>
                            )}
                        </div>
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                            Total Earnings
                        </h3>
                        <div className="text-3xl font-black text-gray-900 tracking-tight mb-3">
                            {earningsParts.whole}
                            <span className="text-xl text-gray-800">
                                {earningsParts.fraction}
                            </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-auto">
                            Gross {formatCurrency(data?.earnings.grossVolume ?? 0)} ·
                            Fee {formatCurrency(data?.earnings.commissionPaid ?? 0)}
                        </p>
                    </div>

                    {/* Completion Rate */}
                    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex flex-col">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-10 h-10 rounded-full bg-gray-50 text-gray-800 flex items-center justify-center border border-gray-100">
                                <CheckCircle2 className="w-5 h-5" />
                            </div>
                            {completionDelta !== null ? (
                                <span
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${
                                        completionDelta >= 0
                                            ? "bg-green-50 text-green-700"
                                            : "bg-red-50 text-red-700"
                                    }`}
                                >
                                    {completionDelta >= 0 ? (
                                        <TrendingUp className="w-3 h-3" />
                                    ) : (
                                        <TrendingDown className="w-3 h-3" />
                                    )}
                                    {completionDelta > 0
                                        ? `+${completionDelta}%`
                                        : `${completionDelta}%`}
                                </span>
                            ) : (
                                <span className="inline-flex items-center bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs font-semibold">
                                    {data?.completion.totalOrders || 0} orders
                                </span>
                            )}
                        </div>
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                            Completion Rate
                        </h3>
                        <div className="text-3xl font-black text-gray-900 tracking-tight mb-3">
                            {completionRate !== null ? `${completionRate}%` : "N/A"}
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-1.5 mb-2">
                            <div
                                className="bg-[#0057d9] h-1.5 rounded-full transition-all duration-500"
                                style={{
                                    width: `${Math.min(100, Math.max(0, completionRate ?? 0))}%`,
                                }}
                            />
                        </div>
                        <p className="text-xs text-gray-500 mt-auto">
                            {data?.completion.completedOrders ?? 0} completed ·{" "}
                            {data?.completion.activeOrders ?? 0} active ·{" "}
                            {data?.completion.cancelledOrders ?? 0} cancelled
                        </p>
                    </div>

                    {/* Average Rating */}
                    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex flex-col">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                                <Star className="w-5 h-5" />
                            </div>
                            <span className="inline-flex items-center bg-blue-50 text-blue-700 px-2 py-1 rounded-full text-xs font-bold">
                                {data?.rating.periodReviewCount
                                    ? `${data.rating.periodReviewCount} in period`
                                    : `${overallReviews} ${overallReviews === 1 ? "review" : "reviews"}`}
                            </span>
                        </div>
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                            Average Rating
                        </h3>
                        <div className="text-3xl font-black text-gray-900 tracking-tight mb-3">
                            {overallReviews > 0 ? overallRating.toFixed(1) : "N/A"}{" "}
                            {overallReviews > 0 && (
                                <span className="text-lg text-gray-500 font-medium">
                                    / 5.0
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-1 mt-auto">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                    key={star}
                                    className={`w-4 h-4 ${
                                        star <= filledStarsCount
                                            ? "text-[#0057d9] fill-[#0057d9]"
                                            : "text-gray-300 fill-gray-200"
                                    }`}
                                />
                            ))}
                            <span className="text-xs text-gray-500 ml-1.5">
                                {overallReviews > 0
                                    ? `(${overallReviews})`
                                    : "No reviews yet"}
                            </span>
                        </div>
                    </div>

                    {/* Response Time */}
                    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex flex-col">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                                <Clock className="w-5 h-5" />
                            </div>
                            {responseDelta !== null ? (
                                <span
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${
                                        responseDelta <= 0
                                            ? "bg-green-50 text-green-700"
                                            : "bg-amber-50 text-amber-800"
                                    }`}
                                >
                                    {responseDelta === 0
                                        ? "Same pace"
                                        : responseDelta < 0
                                          ? `${Math.abs(responseDelta)}m faster`
                                          : `${responseDelta}m slower`}
                                </span>
                            ) : (
                                <span className="inline-flex items-center bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs font-semibold">
                                    {data?.responseTime.sampleCount
                                        ? `${data.responseTime.sampleCount} quotes`
                                        : "No quote data"}
                                </span>
                            )}
                        </div>
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                            Response Time
                        </h3>
                        <div className="text-3xl font-black text-gray-900 tracking-tight mb-2">
                            {responseDisplay.value}{" "}
                            {responseDisplay.unit && (
                                <span className="text-lg text-gray-500 font-medium">
                                    {responseDisplay.unit}
                                </span>
                            )}
                        </div>
                        <div className="text-xs text-gray-500 mt-auto">
                            {data?.responseTime.sampleCount
                                ? `From ${data.responseTime.sampleCount} ${data.responseTime.sampleCount === 1 ? "quote" : "quotes"} · `
                                : "Avg quote speed · "}
                            Baseline: {data?.responseTime.configuredBaseline || "15 Min"}
                        </div>
                    </div>
                </div>
            )}

            {/* Chart Section */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-8">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">
                            Earnings &amp; Completion Trend
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Net provider earnings and completed orders across the selected window
                        </p>
                    </div>
                    <div className="flex items-center gap-6 text-sm font-medium text-gray-600">
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-[#0057d9]" />
                            Earnings
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-gray-900" />
                            Completed Orders
                        </div>
                    </div>
                </div>

                {isInitialLoading ? (
                    <div className="h-64 w-full bg-gray-100 rounded-lg animate-pulse" />
                ) : !hasChartActivity ? (
                    <div className="h-64 w-full flex flex-col items-center justify-center border border-dashed border-gray-200 rounded-xl bg-gray-50/50 text-center px-4">
                        <p className="text-sm font-semibold text-gray-700">
                            No earnings or completed orders in this period
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                            Try switching to 30 Days or Quarter to inspect earlier activity.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <div className="relative h-64 min-w-[480px] w-full flex items-end justify-between gap-2 px-2 sm:px-6 border-b border-gray-200 pb-4">
                            {(data?.trend ?? []).map((point, index) => {
                                const earningsHeight =
                                    point.earnings > 0
                                        ? Math.max(
                                              6,
                                              Math.round((point.earnings / maxEarnings) * 100)
                                          )
                                        : 0;
                                const completedHeight =
                                    point.completedOrders > 0
                                        ? Math.max(
                                              6,
                                              Math.round(
                                                  (point.completedOrders / maxCompleted) * 100
                                              )
                                          )
                                        : 0;
                                const isHovered = hoveredIdx === index;

                                return (
                                    <div
                                        key={`${point.label}-${index}`}
                                        onMouseEnter={() => setHoveredIdx(index)}
                                        onMouseLeave={() => setHoveredIdx(null)}
                                        className="relative flex-1 flex flex-col items-center gap-3 min-w-[36px] group"
                                    >
                                        {isHovered && (
                                            <div className="absolute -top-2 -translate-y-full z-20 bg-gray-900 text-white text-[11px] rounded-lg px-2.5 py-2 shadow-lg whitespace-nowrap pointer-events-none">
                                                <p className="font-bold text-gray-100">
                                                    {point.fullLabel}
                                                </p>
                                                <p className="text-sky-300 mt-0.5">
                                                    Earnings: {formatCurrency(point.earnings)}
                                                </p>
                                                <p className="text-gray-300">
                                                    Completed: {point.completedOrders} /{" "}
                                                    {point.totalOrders} orders
                                                </p>
                                            </div>
                                        )}

                                        <div className="flex items-end justify-center gap-1.5 h-48 w-full">
                                            {/* Earnings Bar */}
                                            <div className="relative w-3.5 sm:w-5 bg-[#eef1f6] h-full rounded-sm overflow-hidden flex items-end">
                                                <div
                                                    className="w-full bg-[#0057d9] rounded-sm transition-all duration-500 group-hover:bg-blue-700"
                                                    style={{ height: `${earningsHeight}%` }}
                                                />
                                            </div>
                                            {/* Completed Orders Bar */}
                                            <div className="relative w-2.5 sm:w-3.5 bg-gray-100 h-full rounded-sm overflow-hidden flex items-end">
                                                <div
                                                    className="w-full bg-gray-900 rounded-sm transition-all duration-500 group-hover:bg-black"
                                                    style={{ height: `${completedHeight}%` }}
                                                />
                                            </div>
                                        </div>

                                        <span className="text-[11px] font-bold text-gray-500 tracking-wider whitespace-nowrap">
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
    );
};

export default ProviderPerformanceMetrics;
