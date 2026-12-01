import {
    Award,
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    Search,
    Users,
} from "lucide-react";
import type { TopProviderItem, TopProvidersSortBy } from "../types/finance";

interface TopProvidersTableProps {
    items: TopProviderItem[];
    totalItems: number;
    page: number;
    limit: number;
    totalPages: number;
    search: string;
    sortBy: TopProvidersSortBy;
    isLoading: boolean;
    periodLabel: string;
    onSearchChange: (value: string) => void;
    onSortChange: (value: TopProvidersSortBy) => void;
    onPageChange: (nextPage: number) => void;
    onViewProviderOrders: (provider: TopProviderItem) => void;
}

const formatCurrency = (value: number): string =>
    `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function TopProvidersTable({
    items,
    totalItems,
    page,
    limit,
    totalPages,
    search,
    sortBy,
    isLoading,
    periodLabel,
    onSearchChange,
    onSortChange,
    onPageChange,
    onViewProviderOrders,
}: TopProvidersTableProps) {
    const getRankBadge = (rank: number) => {
        if (rank === 1) {
            return (
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-100 text-amber-800 font-bold text-xs">
                    #1
                </span>
            );
        }
        if (rank === 2) {
            return (
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-200 text-slate-700 font-bold text-xs">
                    #2
                </span>
            );
        }
        if (rank === 3) {
            return (
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-orange-100 text-orange-800 font-bold text-xs">
                    #3
                </span>
            );
        }
        return (
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-gray-100 text-gray-600 font-semibold text-xs">
                #{rank}
            </span>
        );
    };

    return (
        <div className="space-y-4">
            {/* Search & Sort Bar */}
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Search by provider business, contact, email, or city..."
                        className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-indigo-600"
                    />
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 font-medium">Rank by:</span>
                    <select
                        value={sortBy}
                        onChange={(e) => onSortChange(e.target.value as TopProvidersSortBy)}
                        className="border border-gray-200 rounded-xl text-xs py-2 px-3 text-gray-700 bg-white focus:outline-none focus:border-indigo-600 cursor-pointer"
                    >
                        <option value="providerEarnings">Provider Earnings</option>
                        <option value="commissionAmount">Commission Earned</option>
                        <option value="grossAmount">Gross Volume</option>
                        <option value="totalOrders">Settled Orders</option>
                    </select>
                </div>
            </div>

            {/* Table Card */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                            <Award className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-gray-900">Top Earning Providers</h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                {totalItems} active earning {totalItems === 1 ? "provider" : "providers"} in {periodLabel}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="bg-gray-50/75 border-b border-gray-100 text-gray-500 font-semibold uppercase tracking-wider text-[11px]">
                                <th className="p-4 pl-6 w-16">Rank</th>
                                <th className="p-4">Provider</th>
                                <th className="p-4 text-right">Orders</th>
                                <th className="p-4 text-right">Gross Volume</th>
                                <th className="p-4 text-right">Provider Made</th>
                                <th className="p-4 text-right">Commission Earned</th>
                                <th className="p-4 text-right">Refunded</th>
                                <th className="p-4 pr-6 text-right">Orders</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-gray-700">
                            {isLoading ? (
                                Array.from({ length: 5 }).map((_, idx) => (
                                    <tr key={idx} className="animate-pulse">
                                        <td className="p-4 pl-6">
                                            <div className="h-7 w-7 bg-gray-200 rounded-full" />
                                        </td>
                                        <td className="p-4">
                                            <div className="h-4 bg-gray-200 rounded w-36 mb-1.5" />
                                            <div className="h-3 bg-gray-100 rounded w-24" />
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="h-4 bg-gray-100 rounded w-10 ml-auto" />
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="h-4 bg-gray-200 rounded w-20 ml-auto" />
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="h-4 bg-gray-200 rounded w-20 ml-auto" />
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="h-4 bg-gray-200 rounded w-16 ml-auto" />
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="h-4 bg-gray-100 rounded w-14 ml-auto" />
                                        </td>
                                        <td className="p-4 pr-6 text-right">
                                            <div className="h-7 bg-gray-100 rounded w-20 ml-auto" />
                                        </td>
                                    </tr>
                                ))
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="p-12 text-center text-gray-400">
                                        <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                        <p className="font-medium text-sm text-gray-500">
                                            No provider earnings found
                                        </p>
                                        <p className="text-xs text-gray-400 mt-0.5">
                                            Try expanding the selected time period or clearing your search filter.
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                items.map((provider, idx) => {
                                    const rank = (page - 1) * limit + idx + 1;
                                    return (
                                        <tr
                                            key={provider.providerId}
                                            className="hover:bg-gray-50/50 transition-colors"
                                        >
                                            <td className="p-4 pl-6">{getRankBadge(rank)}</td>
                                            <td className="p-4">
                                                <div className="font-semibold text-gray-900">
                                                    {provider.businessName}
                                                </div>
                                                <div className="text-[11px] text-gray-500 mt-0.5">
                                                    {[provider.contactPerson, provider.city, provider.email]
                                                        .filter(Boolean)
                                                        .join(" • ") || provider.providerId}
                                                </div>
                                            </td>
                                            <td className="p-4 text-right font-semibold text-gray-800">
                                                {provider.totalOrders}
                                            </td>
                                            <td className="p-4 text-right font-semibold text-gray-900">
                                                {formatCurrency(provider.totalGrossAmount)}
                                            </td>
                                            <td className="p-4 text-right font-bold text-blue-700">
                                                {formatCurrency(provider.totalProviderEarnings)}
                                            </td>
                                            <td className="p-4 text-right font-bold text-emerald-700">
                                                <div>+{formatCurrency(provider.totalCommissionAmount)}</div>
                                                <div className="text-[10px] text-gray-400 font-normal">
                                                    Avg {provider.effectiveCommissionRate}% take
                                                </div>
                                            </td>
                                            <td className="p-4 text-right text-rose-600 font-medium">
                                                {provider.totalRefundedAmount > 0
                                                    ? formatCurrency(provider.totalRefundedAmount)
                                                    : "—"}
                                            </td>
                                            <td className="p-4 pr-6 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => onViewProviderOrders(provider)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-[11px] font-semibold text-gray-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 transition-colors cursor-pointer"
                                                >
                                                    View Ledger
                                                    <ExternalLink size={12} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                        <span>
                            Page {page} of {totalPages} ({totalItems} total)
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => onPageChange(Math.max(1, page - 1))}
                                disabled={page <= 1}
                                className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <button
                                type="button"
                                onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                                disabled={page >= totalPages}
                                className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
