import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
    Calendar,
    ChevronRight,
    LifeBuoy,
    Plus,
    RefreshCw,
    Search,
    Users,
} from "lucide-react";
import { useAppSelector } from "@/hooks/storeHook";
import { useRealtimeEvents } from "@/shared/hooks/useRealtimeEvents";
import { ticketApi } from "../api/ticketApi";
import type {
    TicketCategory,
    TicketReporterRole,
    TicketStatus,
} from "../types/ticket.types";
import { CreateTicketModal } from "./CreateTicketModal";
import {
    TicketCategoryBadge,
    TicketPriorityBadge,
    TicketStatusBadge,
} from "./TicketBadges";

interface TicketListViewProps {
    reporterRole: TicketReporterRole;
    detailBasePath: string;
    title?: string;
    subtitle?: string;
}

const STATUS_TABS: Array<{ value: TicketStatus | "ALL"; label: string }> = [
    { value: "ALL", label: "All" },
    { value: "OPEN", label: "Open" },
    { value: "WORKING", label: "Working" },
    { value: "WAITING_ON_USER", label: "Waiting on You" },
    { value: "RESOLVED", label: "Resolved" },
    { value: "CLOSED", label: "Closed" },
];

const CATEGORY_FILTER_OPTIONS: Array<{
    value: TicketCategory | "ALL";
    label: string;
}> = [
    { value: "ALL", label: "All Categories" },
    { value: "ORDER", label: "Order" },
    { value: "PAYMENT", label: "Payment" },
    { value: "TRANSACTION", label: "Transaction" },
    { value: "WALLET", label: "Wallet" },
    { value: "ACCOUNT", label: "Account" },
    { value: "GENERAL", label: "General" },
];

export function TicketListView({
    reporterRole,
    detailBasePath,
    title = "Support & Dispute Tickets",
    subtitle = "Track order disputes, payment/wallet queries, and general support requests.",
}: TicketListViewProps) {
    const navigate = useNavigate();
    const currentUserId = useAppSelector((state) => state.auth.user?.id);
    const [statusFilter, setStatusFilter] = useState<TicketStatus | "ALL">("ALL");
    const [categoryFilter, setCategoryFilter] = useState<TicketCategory | "ALL">(
        "ALL"
    );
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [isCreateOpen, setIsCreateOpen] = useState(false);

    const ticketsQuery = useQuery({
        queryKey: [
            "tickets",
            "my",
            reporterRole,
            statusFilter,
            categoryFilter,
            search,
            page,
        ],
        queryFn: async () => {
            const res = await ticketApi.getMyTickets({
                portalRole: reporterRole,
                status: statusFilter === "ALL" ? undefined : statusFilter,
                category: categoryFilter === "ALL" ? undefined : categoryFilter,
                search: search.trim() || undefined,
                page,
                limit: 12,
            });
            return res.data.data;
        },
        placeholderData: keepPreviousData,
    });

    useRealtimeEvents(
        ["ticket:sync"],
        () => {
            void ticketsQuery.refetch();
        },
        () => {
            void ticketsQuery.refetch();
        }
    );

    const tickets = ticketsQuery.data?.items ?? [];
    const totalPages = ticketsQuery.data?.totalPages ?? 1;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight flex items-center gap-2.5">
                        <LifeBuoy className="text-blue-600" size={26} />
                        {title}
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">{subtitle}</p>
                </div>

                <div className="flex items-center gap-2.5 self-start sm:self-auto">
                    <button
                        type="button"
                        onClick={() => void ticketsQuery.refetch()}
                        className="p-2.5 rounded-xl border border-gray-200 bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-50 cursor-pointer"
                        title="Refresh"
                    >
                        <RefreshCw
                            size={15}
                            className={ticketsQuery.isFetching ? "animate-spin" : ""}
                        />
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsCreateOpen(true)}
                        className="px-4 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                        <Plus size={16} />
                        New Ticket
                    </button>
                </div>
            </div>

            <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {STATUS_TABS.map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => {
                                setStatusFilter(tab.value);
                                setPage(1);
                            }}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                                statusFilter === tab.value
                                    ? "bg-gray-900 text-white"
                                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2.5">
                    <select
                        value={categoryFilter}
                        onChange={(e) => {
                            setCategoryFilter(
                                e.target.value as TicketCategory | "ALL"
                            );
                            setPage(1);
                        }}
                        className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 outline-none"
                    >
                        {CATEGORY_FILTER_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>

                    <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                        <Search
                            size={14}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Search #TKT or subject..."
                            className="w-full bg-white border border-gray-200 rounded-xl pl-8 pr-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-100"
                        />
                    </div>
                </div>
            </div>

            {ticketsQuery.isLoading ? (
                <div className="flex justify-center py-20">
                    <div className="w-9 h-9 border-2 border-gray-900 border-t-transparent rounded-full animate-spin" />
                </div>
            ) : tickets.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-200/80 p-12 text-center space-y-3 shadow-2xs">
                    <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <LifeBuoy size={26} />
                    </div>
                    <h2 className="text-lg font-bold text-gray-900">
                        No support tickets found
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                        Need help with an order, wallet transaction, payment, or account question? Raise a ticket and our support team will assist you.
                    </p>
                    <button
                        type="button"
                        onClick={() => setIsCreateOpen(true)}
                        className="mt-2 px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus size={15} />
                        Raise a Ticket
                    </button>
                </div>
            ) : (
                <div className="grid gap-3.5">
                    {tickets.map((ticket) => (
                        <div
                            key={ticket.id}
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                                navigate(`${detailBasePath}/${ticket.id}`)
                            }
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    navigate(`${detailBasePath}/${ticket.id}`);
                                }
                            }}
                            className="bg-white hover:bg-gray-50/50 rounded-2xl border border-gray-200 p-5 shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                            <div className="space-y-2 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2.5 py-0.5 rounded-md bg-gray-900 text-white text-[11px] font-bold tracking-wide">
                                        #{ticket.ticketNumber}
                                    </span>
                                    <TicketStatusBadge status={ticket.status} />
                                    <TicketCategoryBadge
                                        category={ticket.category}
                                    />
                                    <TicketPriorityBadge
                                        priority={ticket.priority}
                                    />
                                    {currentUserId &&
                                        ticket.reporterId !== currentUserId &&
                                        ticket.includeCounterpartyInChat && (
                                            <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-bold inline-flex items-center gap-1">
                                                <Users size={11} />
                                                Mediation Invite
                                            </span>
                                        )}
                                </div>

                                <h3 className="text-base font-bold text-gray-900 line-clamp-1">
                                    {ticket.subject}
                                </h3>
                                <p className="text-xs text-gray-500 line-clamp-1">
                                    {ticket.description}
                                </p>

                                <div className="flex flex-wrap items-center gap-4 text-[11px] text-gray-500 font-medium pt-0.5">
                                    {ticket.referenceLabel && (
                                        <span className="text-gray-700 font-semibold">
                                            Ref: {ticket.referenceLabel}
                                        </span>
                                    )}
                                    {ticket.assignedAdmin && (
                                        <span>
                                            Assigned to:{" "}
                                            <strong className="text-gray-800">
                                                {ticket.assignedAdmin.name}
                                            </strong>
                                        </span>
                                    )}
                                    {ticket.createdAt && (
                                        <span className="inline-flex items-center gap-1">
                                            <Calendar size={12} />
                                            {new Date(
                                                ticket.createdAt
                                            ).toLocaleDateString()}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="shrink-0 flex items-center gap-2 text-xs font-bold text-indigo-700 bg-indigo-50 px-3.5 py-2 rounded-xl self-start sm:self-center">
                                <span>Open Workspace</span>
                                <ChevronRight size={14} />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {totalPages > 1 && (
                <div className="flex justify-center items-center gap-3 pt-2">
                    <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 disabled:opacity-50 cursor-pointer"
                    >
                        Previous
                    </button>
                    <span className="text-xs font-semibold text-gray-600">
                        Page {page} of {totalPages}
                    </span>
                    <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() =>
                            setPage((p) => Math.min(totalPages, p + 1))
                        }
                        className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 disabled:opacity-50 cursor-pointer"
                    >
                        Next
                    </button>
                </div>
            )}

            <CreateTicketModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                reporterRole={reporterRole}
                onCreated={(created) => {
                    void ticketsQuery.refetch();
                    navigate(`${detailBasePath}/${created.id}`);
                }}
            />
        </div>
    );
}
