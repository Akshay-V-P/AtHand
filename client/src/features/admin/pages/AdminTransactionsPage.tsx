import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { adminServices } from "../services/adminServices";
import StatCard from "../components/StatCard";
import TopProvidersTable from "../components/TopProvidersTable";
import { getFinancePeriodRange } from "../utils/financePeriod";
import {
    openFinanceReportPrintWindow,
    renderFinanceReportToPrintWindow,
} from "../utils/transactionReportPdf";
import type {
    FinancePeriod,
    FinanceReportScope,
    TopProviderItem,
    TopProvidersSortBy,
} from "../types/finance";
import {
    TrendingUp,
    DollarSign,
    Briefcase,
    RotateCcw,
    RefreshCw,
    Search,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    CheckCircle2,
    Calendar,
    Award,
    ListOrdered,
    Download,
    FileText,
    X,
} from "lucide-react";
import toast from "react-hot-toast";
import { isAxiosError } from "axios";

type ActiveTab = "ledger" | "providers";

const PERIOD_OPTIONS: { value: FinancePeriod; label: string }[] = [
    { value: "ALL", label: "All Time" },
    { value: "WEEK", label: "Week" },
    { value: "MONTH", label: "Month" },
    { value: "YEAR", label: "Year" },
];

const PAGE_LIMIT = 10;

const getErrorMessage = (err: unknown, fallback: string): string => {
    if (isAxiosError<{ message?: string }>(err)) {
        return err.response?.data?.message || fallback;
    }
    return fallback;
};

export default function AdminTransactionsPage() {
    const [activeTab, setActiveTab] = useState<ActiveTab>("ledger");

    // Global time-range filter
    const [period, setPeriod] = useState<FinancePeriod>("ALL");
    const [periodOffset, setPeriodOffset] = useState(0);

    const periodRange = useMemo(
        () => getFinancePeriodRange(period, periodOffset),
        [period, periodOffset]
    );

    // Order ledger filter state
    const [ledgerPage, setLedgerPage] = useState(1);
    const [ledgerSearch, setLedgerSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [selectedProvider, setSelectedProvider] = useState<{
        id: string;
        name: string;
    } | null>(null);

    // Top providers filter state
    const [providerPage, setProviderPage] = useState(1);
    const [providerSearch, setProviderSearch] = useState("");
    const [providerSortBy, setProviderSortBy] =
        useState<TopProvidersSortBy>("providerEarnings");

    // PDF report export state
    const [isExporting, setIsExporting] = useState(false);
    const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
    const exportMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isExportMenuOpen) return;
        const handleClickOutside = (event: MouseEvent) => {
            if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
                setIsExportMenuOpen(false);
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsExportMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isExportMenuOpen]);

    const summaryQuery = useQuery({
        queryKey: ["admin", "finances", "summary", periodRange.startDate, periodRange.endDate],
        queryFn: async () => {
            const res = await adminServices.getFinancialSummary({
                startDate: periodRange.startDate,
                endDate: periodRange.endDate,
            });
            return res.data.data;
        },
        placeholderData: keepPreviousData,
    });

    const ledgerQuery = useQuery({
        queryKey: [
            "admin",
            "finances",
            "ledger",
            {
                page: ledgerPage,
                limit: PAGE_LIMIT,
                search: ledgerSearch || undefined,
                status: statusFilter || undefined,
                providerId: selectedProvider?.id || undefined,
                startDate: periodRange.startDate,
                endDate: periodRange.endDate,
            },
        ],
        queryFn: async () => {
            const res = await adminServices.getCommissionLedger({
                page: ledgerPage,
                limit: PAGE_LIMIT,
                search: ledgerSearch || undefined,
                status: statusFilter || undefined,
                providerId: selectedProvider?.id || undefined,
                startDate: periodRange.startDate,
                endDate: periodRange.endDate,
            });
            return res.data.data;
        },
        enabled: activeTab === "ledger",
        placeholderData: keepPreviousData,
    });

    const providersQuery = useQuery({
        queryKey: [
            "admin",
            "finances",
            "top-providers",
            {
                page: providerPage,
                limit: PAGE_LIMIT,
                search: providerSearch || undefined,
                sortBy: providerSortBy,
                startDate: periodRange.startDate,
                endDate: periodRange.endDate,
            },
        ],
        queryFn: async () => {
            const res = await adminServices.getTopProviders({
                page: providerPage,
                limit: PAGE_LIMIT,
                search: providerSearch || undefined,
                sortBy: providerSortBy,
                startDate: periodRange.startDate,
                endDate: periodRange.endDate,
            });
            return res.data.data;
        },
        enabled: activeTab === "providers",
        placeholderData: keepPreviousData,
    });

    useEffect(() => {
        if (summaryQuery.error) {
            toast.error(getErrorMessage(summaryQuery.error, "Failed to load financial summary"));
        }
    }, [summaryQuery.error]);

    useEffect(() => {
        if (ledgerQuery.error) {
            toast.error(getErrorMessage(ledgerQuery.error, "Failed to load commission ledger"));
        }
    }, [ledgerQuery.error]);

    useEffect(() => {
        if (providersQuery.error) {
            toast.error(getErrorMessage(providersQuery.error, "Failed to load top providers"));
        }
    }, [providersQuery.error]);

    const summary = summaryQuery.data ?? null;
    const ledgerItems = ledgerQuery.data?.items ?? [];
    const ledgerTotalItems = ledgerQuery.data?.total ?? 0;
    const ledgerTotalPages = ledgerQuery.data?.totalPages ?? 1;
    const isLedgerLoading = ledgerQuery.isLoading;

    const providerItems = providersQuery.data?.items ?? [];
    const providerTotalItems = providersQuery.data?.total ?? 0;
    const providerTotalPages = providersQuery.data?.totalPages ?? 1;
    const isProvidersLoading = providersQuery.isLoading;

    const isRefreshing =
        summaryQuery.isFetching ||
        (activeTab === "ledger" ? ledgerQuery.isFetching : providersQuery.isFetching);

    const handlePeriodChange = (nextPeriod: FinancePeriod) => {
        setPeriod(nextPeriod);
        setPeriodOffset(0);
        setLedgerPage(1);
        setProviderPage(1);
    };

    const handleStepPeriod = (delta: number) => {
        setPeriodOffset((prev) => Math.min(0, prev + delta));
        setLedgerPage(1);
        setProviderPage(1);
    };

    const handleRefresh = () => {
        void summaryQuery.refetch();
        if (activeTab === "ledger") {
            void ledgerQuery.refetch();
        } else {
            void providersQuery.refetch();
        }
    };

    const handleViewProviderOrders = (provider: TopProviderItem) => {
        setSelectedProvider({ id: provider.providerId, name: provider.businessName });
        setLedgerPage(1);
        setActiveTab("ledger");
    };

    const handleExportPdf = async (scope: FinanceReportScope) => {
        setIsExportMenuOpen(false);
        if (isExporting) return;

        const printWindow = openFinanceReportPrintWindow();
        if (!printWindow) {
            toast.error("Pop-up blocked. Please allow pop-ups to export PDF report.");
            return;
        }

        setIsExporting(true);
        try {
            const res = await adminServices.getFinanceReport({
                scope,
                startDate: periodRange.startDate,
                endDate: periodRange.endDate,
                status: statusFilter || undefined,
                providerId: selectedProvider?.id || undefined,
                search: ledgerSearch.trim() || undefined,
                providerSearch: providerSearch.trim() || undefined,
                sortBy: providerSortBy,
            });

            renderFinanceReportToPrintWindow(printWindow, res.data.data, {
                periodLabel: periodRange.label,
                scope,
                ledgerSearch: ledgerSearch.trim() || undefined,
                statusFilter: statusFilter || undefined,
                selectedProviderName: selectedProvider?.name,
                providerSearch: providerSearch.trim() || undefined,
                providerSortBy,
            });
        } catch (err) {
            printWindow.close();
            toast.error(getErrorMessage(err, "Failed to export financial report"));
        } finally {
            setIsExporting(false);
        }
    };

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return "—";
        try {
            return new Intl.DateTimeFormat("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            }).format(new Date(dateStr));
        } catch {
            return dateStr;
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case "ALLOCATED":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                        <CheckCircle2 size={12} /> Allocated
                    </span>
                );
            case "REFUNDED":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
                        <RotateCcw size={12} /> Refunded
                    </span>
                );
            case "PARTIALLY_REFUNDED":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                        <RotateCcw size={12} /> Partial Refund
                    </span>
                );
            default:
                return (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-800">
                        {status}
                    </span>
                );
        }
    };

    const netPlatformMargin =
        summary && summary.totalGrossAmount > 0
            ? ((summary.totalCommissionAmount / summary.totalGrossAmount) * 100).toFixed(1)
            : "0.0";

    return (
        <div className="p-8 space-y-6 max-w-7xl mx-auto">
            {/* Header & Global Period Filter */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                        Financial Ledger & Commissions
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Marketplace gross volume, platform commission, and provider payouts ({periodRange.label})
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Period Segmented Selector */}
                    <div className="inline-flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200">
                        {PERIOD_OPTIONS.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => handlePeriodChange(option.value)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                    period === option.value
                                        ? "bg-white text-indigo-700 shadow-xs"
                                        : "text-gray-600 hover:text-gray-900"
                                }`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>

                    {/* Period Stepper (visible for Week / Month / Year) */}
                    {period !== "ALL" && (
                        <div className="inline-flex items-center bg-white border border-gray-200 rounded-xl px-1.5 py-1 text-xs font-semibold text-gray-700 shadow-xs">
                            <button
                                type="button"
                                onClick={() => handleStepPeriod(-1)}
                                aria-label="Previous period"
                                className="p-1 rounded-lg hover:bg-gray-100 text-gray-600 cursor-pointer"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <span className="px-2 whitespace-nowrap">{periodRange.label}</span>
                            <button
                                type="button"
                                onClick={() => handleStepPeriod(1)}
                                disabled={periodOffset >= 0}
                                aria-label="Next period"
                                className="p-1 rounded-lg hover:bg-gray-100 text-gray-600 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={handleRefresh}
                        disabled={isRefreshing}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
                        Refresh
                    </button>

                    {/* Export Report to PDF Dropdown */}
                    <div className="relative" ref={exportMenuRef}>
                        <button
                            type="button"
                            onClick={() => setIsExportMenuOpen((prev) => !prev)}
                            disabled={isExporting}
                            aria-haspopup="menu"
                            aria-expanded={isExportMenuOpen}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 shadow-xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            <Download size={14} className={isExporting ? "animate-bounce" : ""} />
                            {isExporting ? "Exporting..." : "Export PDF"}
                            <ChevronDown size={13} />
                        </button>

                        {isExportMenuOpen && (
                            <div
                                role="menu"
                                className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 z-30"
                            >
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() =>
                                        void handleExportPdf(
                                            activeTab === "ledger" ? "ledger" : "providers"
                                        )
                                    }
                                    className="w-full text-left px-3.5 py-2.5 hover:bg-gray-50 transition-colors cursor-pointer flex items-start gap-2.5"
                                >
                                    <FileText size={15} className="text-indigo-600 mt-0.5 shrink-0" />
                                    <div>
                                        <div className="text-xs font-semibold text-gray-900">
                                            Export Current View
                                        </div>
                                        <div className="text-[11px] text-gray-500 mt-0.5">
                                            {activeTab === "ledger"
                                                ? "Summary KPIs + filtered Order Ledger"
                                                : "Summary KPIs + filtered Top Providers"}
                                        </div>
                                    </div>
                                </button>
                                <div className="my-1 border-t border-gray-100" />
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => void handleExportPdf("all")}
                                    className="w-full text-left px-3.5 py-2.5 hover:bg-gray-50 transition-colors cursor-pointer flex items-start gap-2.5"
                                >
                                    <Download size={15} className="text-emerald-600 mt-0.5 shrink-0" />
                                    <div>
                                        <div className="text-xs font-semibold text-gray-900">
                                            Export Full Financial Report
                                        </div>
                                        <div className="text-[11px] text-gray-500 mt-0.5">
                                            Summary + Order Ledger + Top Providers
                                        </div>
                                    </div>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <StatCard
                    icon={<TrendingUp className="w-5 h-5 text-indigo-600" />}
                    title="Gross Marketplace Volume"
                    value={`₹${(summary?.totalGrossAmount ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                    subtitle={
                        summary?.totalPartsAmount || summary?.totalLabourAmount
                            ? `Parts: ₹${(summary?.totalPartsAmount ?? 0).toLocaleString()} | Labour: ₹${(summary?.totalLabourAmount ?? 0).toLocaleString()}`
                            : `${summary?.totalAllocations ?? 0} settled orders`
                    }
                    trend={periodRange.label}
                    trendType="positive"
                    iconBg="bg-indigo-50"
                />
                <StatCard
                    icon={<DollarSign className="w-5 h-5 text-emerald-600" />}
                    title="Platform Commission Earned"
                    value={`₹${(summary?.totalCommissionAmount ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                    subtitle={
                        summary?.totalPartsCommissionAmount || summary?.totalLabourCommissionAmount
                            ? `Parts: ₹${(summary?.totalPartsCommissionAmount ?? 0).toLocaleString()} | Labour: ₹${(summary?.totalLabourCommissionAmount ?? 0).toLocaleString()}`
                            : `Avg take rate: ${netPlatformMargin}%`
                    }
                    trend={`${netPlatformMargin}%`}
                    trendType="positive"
                    iconBg="bg-emerald-50"
                />
                <StatCard
                    icon={<Briefcase className="w-5 h-5 text-blue-600" />}
                    title="Provider Net Earnings"
                    value={`₹${(summary?.totalProviderEarnings ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                    subtitle="Distributed to provider wallets"
                    trend="Disbursed"
                    trendType="neutral"
                    iconBg="bg-blue-50"
                />
                <StatCard
                    icon={<RotateCcw className="w-5 h-5 text-rose-600" />}
                    title="Total Refunded Amount"
                    value={`₹${(summary?.totalRefundedAmount ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                    subtitle="Proportionally reversed"
                    trend="Audited"
                    trendType="neutral"
                    iconBg="bg-rose-50"
                />
            </div>

            {/* View Switcher Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200">
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab("ledger")}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                            activeTab === "ledger"
                                ? "border-indigo-600 text-indigo-700"
                                : "border-transparent text-gray-500 hover:text-gray-800"
                        }`}
                    >
                        <ListOrdered size={15} />
                        Order Ledger
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("providers")}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                            activeTab === "providers"
                                ? "border-indigo-600 text-indigo-700"
                                : "border-transparent text-gray-500 hover:text-gray-800"
                        }`}
                    >
                        <Award size={15} />
                        Top Providers
                    </button>
                </div>

                {activeTab === "ledger" && selectedProvider && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 mb-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-200">
                        <span>Provider: {selectedProvider.name}</span>
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedProvider(null);
                                setLedgerPage(1);
                            }}
                            aria-label="Clear provider filter"
                            className="p-0.5 rounded-full hover:bg-indigo-100 cursor-pointer"
                        >
                            <X size={12} />
                        </button>
                    </div>
                )}
            </div>

            {activeTab === "providers" ? (
                <TopProvidersTable
                    items={providerItems}
                    totalItems={providerTotalItems}
                    page={providerPage}
                    limit={PAGE_LIMIT}
                    totalPages={providerTotalPages}
                    search={providerSearch}
                    sortBy={providerSortBy}
                    isLoading={isProvidersLoading}
                    periodLabel={periodRange.label}
                    onSearchChange={(val) => {
                        setProviderSearch(val);
                        setProviderPage(1);
                    }}
                    onSortChange={(val) => {
                        setProviderSortBy(val);
                        setProviderPage(1);
                    }}
                    onPageChange={(nextPage) => setProviderPage(nextPage)}
                    onViewProviderOrders={handleViewProviderOrders}
                />
            ) : (
                <>
                    {/* Filter & Search Bar */}
                    <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="relative flex-1 max-w-md">
                            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={ledgerSearch}
                                onChange={(e) => {
                                    setLedgerSearch(e.target.value);
                                    setLedgerPage(1);
                                }}
                                placeholder="Search by order #, category..."
                                className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-indigo-600"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <select
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setLedgerPage(1);
                                }}
                                className="border border-gray-200 rounded-xl text-xs py-2 px-3 text-gray-700 bg-white focus:outline-none focus:border-indigo-600 cursor-pointer"
                            >
                                <option value="">All Statuses</option>
                                <option value="ALLOCATED">Allocated</option>
                                <option value="REFUNDED">Refunded</option>
                                <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
                            </select>
                        </div>
                    </div>

                    {/* Commission Ledger Table */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
                        <div className="p-4 sm:p-6 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-bold text-gray-900">
                                    Platform Financial Ledger
                                </h2>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {ledgerTotalItems} total transactions recorded in {periodRange.label}
                                </p>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-gray-50/75 border-b border-gray-100 text-gray-500 font-semibold uppercase tracking-wider text-[11px]">
                                        <th className="p-4 pl-6">Order Details</th>
                                        <th className="p-4">Category</th>
                                        <th className="p-4">Payment Method</th>
                                        <th className="p-4 text-right">Gross Amount</th>
                                        <th className="p-4 text-right">Commission (%)</th>
                                        <th className="p-4 text-right">Platform Take</th>
                                        <th className="p-4 text-right">Provider Earnings</th>
                                        <th className="p-4">Status</th>
                                        <th className="p-4 pr-6">Date</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 text-gray-700">
                                    {isLedgerLoading ? (
                                        Array.from({ length: 5 }).map((_, i) => (
                                            <tr key={i} className="animate-pulse">
                                                <td className="p-4 pl-6">
                                                    <div className="h-4 bg-gray-200 rounded w-28"></div>
                                                </td>
                                                <td className="p-4">
                                                    <div className="h-4 bg-gray-200 rounded w-20"></div>
                                                </td>
                                                <td className="p-4">
                                                    <div className="h-4 bg-gray-100 rounded w-16"></div>
                                                </td>
                                                <td className="p-4 text-right">
                                                    <div className="h-4 bg-gray-200 rounded w-16 ml-auto"></div>
                                                </td>
                                                <td className="p-4 text-right">
                                                    <div className="h-4 bg-gray-100 rounded w-12 ml-auto"></div>
                                                </td>
                                                <td className="p-4 text-right">
                                                    <div className="h-4 bg-gray-200 rounded w-14 ml-auto"></div>
                                                </td>
                                                <td className="p-4 text-right">
                                                    <div className="h-4 bg-gray-200 rounded w-16 ml-auto"></div>
                                                </td>
                                                <td className="p-4">
                                                    <div className="h-4 bg-gray-100 rounded w-16"></div>
                                                </td>
                                                <td className="p-4 pr-6">
                                                    <div className="h-4 bg-gray-100 rounded w-24"></div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : ledgerItems.length === 0 ? (
                                        <tr>
                                            <td colSpan={9} className="p-12 text-center text-gray-400">
                                                <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                                <p className="font-medium text-sm text-gray-500">
                                                    No ledger records found
                                                </p>
                                                <p className="text-xs text-gray-400 mt-0.5">
                                                    Commission entries will appear automatically when orders are paid.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        ledgerItems.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="hover:bg-gray-50/50 transition-colors"
                                            >
                                                <td className="p-4 pl-6 font-semibold text-gray-900">
                                                    #{item.orderNumber || item.orderId}
                                                </td>
                                                <td className="p-4">
                                                    <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-800 font-medium">
                                                        {item.categoryName || "General"}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-gray-600 font-mono text-[11px]">
                                                    {item.paymentMethod}
                                                </td>
                                                <td className="p-4 text-right font-bold text-gray-900">
                                                    <div>
                                                        ₹{item.grossAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                                    </div>
                                                    {(item.partsAmount !== undefined ||
                                                        item.labourAmount !== undefined) && (
                                                        <div className="text-[10px] text-gray-400 font-normal">
                                                            P: ₹{(item.partsAmount ?? 0).toLocaleString()} | L: ₹
                                                            {(item.labourAmount ?? 0).toLocaleString()}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-4 text-right text-indigo-700 font-semibold">
                                                    <div>{item.commissionPercentage}%</div>
                                                    {item.partsCommissionPercentage !== undefined && (
                                                        <div className="text-[10px] text-gray-400 font-normal">
                                                            L: {item.labourCommissionPercentage ?? item.commissionPercentage}% | P:{" "}
                                                            {item.partsCommissionPercentage}%
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-4 text-right font-bold text-emerald-700">
                                                    <div>
                                                        +₹{item.commissionAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                                    </div>
                                                    {(item.partsCommissionAmount !== undefined ||
                                                        item.labourCommissionAmount !== undefined) && (
                                                        <div className="text-[10px] text-gray-400 font-normal">
                                                            P: ₹{(item.partsCommissionAmount ?? 0).toLocaleString()} | L: ₹
                                                            {(item.labourCommissionAmount ?? 0).toLocaleString()}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-4 text-right font-bold text-blue-700">
                                                    ₹{item.providerEarnings.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="p-4">{getStatusBadge(item.status)}</td>
                                                <td className="p-4 pr-6 text-gray-500 whitespace-nowrap">
                                                    {formatDate(item.createdAt)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        {ledgerTotalPages > 1 && (
                            <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                                <span>
                                    Page {ledgerPage} of {ledgerTotalPages} ({ledgerTotalItems} total)
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                                        disabled={ledgerPage <= 1}
                                        className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                                    >
                                        <ChevronLeft size={16} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setLedgerPage((p) => Math.min(ledgerTotalPages, p + 1))
                                        }
                                        disabled={ledgerPage >= ledgerTotalPages}
                                        className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                                    >
                                        <ChevronRight size={16} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
