import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
    AlertTriangle,
    Calendar,
    ChevronRight,
    Clock,
    Inbox,
    RefreshCw,
    Search,
    ShieldAlert,
    UserCheck,
} from "lucide-react";
import {
    TicketCategoryBadge,
    TicketPriorityBadge,
    TicketStatusBadge,
    ticketApi,
} from "@/features/tickets";
import type {
    TicketCategory,
    TicketPriority,
    TicketStatus,
} from "@/features/tickets";
import { useAppSelector } from "@/hooks/storeHook";
import { useRealtimeEvents } from "@/shared/hooks/useRealtimeEvents";

const STATUS_TABS: Array<{ value: TicketStatus | "ALL"; label: string }> = [
    { value: "ALL", label: "All Tickets" },
    { value: "OPEN", label: "Open" },
    { value: "WORKING", label: "Working" },
    { value: "WAITING_ON_USER", label: "Waiting on User" },
    { value: "RESOLVED", label: "Resolved" },
    { value: "CLOSED", label: "Closed" },
];

export default function ResolutionCenterPage() {
    const navigate = useNavigate();
    const adminUser = useAppSelector((state) => state.admin.admin);

    const [statusFilter, setStatusFilter] = useState<TicketStatus | "ALL">("ALL");
    const [categoryFilter, setCategoryFilter] = useState<TicketCategory | "ALL">(
        "ALL"
    );
    const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "ALL">(
        "ALL"
    );
    const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const agentsQuery = useQuery({
        queryKey: ["tickets", "admin", "agents"],
        queryFn: async () => {
            const res = await ticketApi.getAdminAgents();
            return res.data.data;
        },
        staleTime: 60 * 1000,
    });

    const queueQuery = useQuery({
        queryKey: [
            "tickets",
            "admin",
            "queue",
            statusFilter,
            categoryFilter,
            priorityFilter,
            assigneeFilter,
            search,
            page,
        ],
        queryFn: async () => {
            const res = await ticketApi.getAdminTickets({
                status: statusFilter === "ALL" ? undefined : statusFilter,
                category: categoryFilter === "ALL" ? undefined : categoryFilter,
                priority: priorityFilter === "ALL" ? undefined : priorityFilter,
                assignedAdminId:
                    assigneeFilter === "ALL" ? undefined : assigneeFilter,
                search: search.trim() || undefined,
                page,
                limit: 15,
            });
            return res.data.data;
        },
        placeholderData: keepPreviousData,
    });

    useRealtimeEvents(
        ["ticket:sync"],
        () => {
            void queueQuery.refetch();
        },
        () => {
            void queueQuery.refetch();
        }
    );

    const stats = queueQuery.data?.stats;
    const tickets = queueQuery.data?.items ?? [];
    const totalPages = queueQuery.data?.totalPages ?? 1;
    const agents = agentsQuery.data ?? [];

    return (
        <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2.5">
                        <ShieldAlert className="text-indigo-600" size={28} />
                        Resolution Center
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Manage incoming customer & provider disputes, assign admins, and resolve via chat or phone.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    {adminUser?.id && (
                        <button
                            type="button"
                            onClick={() => {
                                setAssigneeFilter((prev) =>
                                    prev === adminUser.id ? "ALL" : adminUser.id
                                );
                                setPage(1);
                            }}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                assigneeFilter === adminUser.id
                                    ? "bg-indigo-600 text-white border-indigo-600"
                                    : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                            }`}
                        >
                            <UserCheck size={14} />
                            Assigned to Me
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => void queueQuery.refetch()}
                        className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <RefreshCw
                            size={14}
                            className={queueQuery.isFetching ? "animate-spin" : ""}
                        />
                        Refresh
                    </button>
                </div>
            </div>

            {/* KPI Summary Cards */}
            {stats && (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase text-gray-400 block">
                            Open Queue
                        </span>
                        <p className="text-2xl font-black text-blue-600 mt-1">
                            {stats.open}
                        </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase text-gray-400 block">
                            Working
                        </span>
                        <p className="text-2xl font-black text-amber-600 mt-1">
                            {stats.working}
                        </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase text-gray-400 block">
                            Unassigned
                        </span>
                        <p className="text-2xl font-black text-purple-600 mt-1">
                            {stats.unassigned}
                        </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase text-gray-400 block">
                            Urgent Active
                        </span>
                        <p className="text-2xl font-black text-rose-600 mt-1 flex items-center gap-1.5">
                            {stats.urgent}
                            {stats.urgent > 0 && <AlertTriangle size={18} />}
                        </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase text-gray-400 block">
                            Resolved / Closed
                        </span>
                        <p className="text-2xl font-black text-emerald-600 mt-1">
                            {stats.resolved + stats.closed}
                        </p>
                    </div>
                </div>
            )}

            {/* Filters */}
            <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {STATUS_TABS.map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => {
                                setStatusFilter(tab.value);
                                setPage(1);
                            }}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                                statusFilter === tab.value
                                    ? "bg-gray-900 text-white"
                                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="relative">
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
                            placeholder="Search #TKT, subject, ref..."
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-8 pr-3 py-2 text-xs outline-none focus:bg-white"
                        />
                    </div>

                    <select
                        value={categoryFilter}
                        onChange={(e) => {
                            setCategoryFilter(
                                e.target.value as TicketCategory | "ALL"
                            );
                            setPage(1);
                        }}
                        className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 outline-none"
                    >
                        <option value="ALL">All Categories</option>
                        <option value="ORDER">Order</option>
                        <option value="PAYMENT">Payment</option>
                        <option value="TRANSACTION">Transaction</option>
                        <option value="WALLET">Wallet</option>
                        <option value="ACCOUNT">Account</option>
                        <option value="GENERAL">General</option>
                    </select>

                    <select
                        value={priorityFilter}
                        onChange={(e) => {
                            setPriorityFilter(
                                e.target.value as TicketPriority | "ALL"
                            );
                            setPage(1);
                        }}
                        className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 outline-none"
                    >
                        <option value="ALL">All Priorities</option>
                        <option value="URGENT">Urgent</option>
                        <option value="HIGH">High</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="LOW">Low</option>
                    </select>

                    <select
                        value={assigneeFilter}
                        onChange={(e) => {
                            setAssigneeFilter(e.target.value);
                            setPage(1);
                        }}
                        className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 outline-none"
                    >
                        <option value="ALL">All Assignees</option>
                        <option value="UNASSIGNED">Unassigned Only</option>
                        {agents.map((agent) => (
                            <option key={agent.id} value={agent.id}>
                                {agent.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Ticket Queue */}
            {queueQuery.isLoading ? (
                <div className="flex justify-center py-20">
                    <div className="w-9 h-9 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                </div>
            ) : tickets.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center space-y-2">
                    <Inbox size={30} className="text-gray-300 mx-auto" />
                    <h3 className="text-base font-bold text-gray-800">
                        No tickets match these filters
                    </h3>
                    <p className="text-xs text-gray-500">
                        Adjust status, category, or assignee filters to inspect other tickets.
                    </p>
                </div>
            ) : (
                <div className="grid gap-3.5">
                    {tickets.map((ticket) => (
                        <div
                            key={ticket.id}
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                                navigate(`/admin/resolution-center/${ticket.id}`)
                            }
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    navigate(
                                        `/admin/resolution-center/${ticket.id}`
                                    );
                                }
                            }}
                            className="bg-white hover:bg-indigo-50/20 rounded-2xl border border-gray-200 p-5 shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                            <div className="space-y-2 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2.5 py-0.5 rounded-md bg-gray-900 text-white text-[11px] font-bold">
                                        #{ticket.ticketNumber}
                                    </span>
                                    <TicketStatusBadge status={ticket.status} />
                                    <TicketCategoryBadge
                                        category={ticket.category}
                                    />
                                    <TicketPriorityBadge
                                        priority={ticket.priority}
                                    />
                                    <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[11px] font-bold">
                                        {ticket.reporterRole}
                                    </span>
                                </div>

                                <h3 className="text-base font-bold text-gray-900 line-clamp-1">
                                    {ticket.subject}
                                </h3>

                                <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                                    <span>
                                        Reporter:{" "}
                                        <strong className="text-gray-800">
                                            {ticket.reporterRole === "PROVIDER"
                                                ? ticket.reporter
                                                      ?.businessName ||
                                                  ticket.reporter?.name ||
                                                  "Provider"
                                                : ticket.reporter?.name ||
                                                  "Customer"}
                                        </strong>
                                    </span>
                                    {ticket.referenceLabel && (
                                        <span className="text-indigo-700 font-semibold">
                                            {ticket.referenceLabel}
                                        </span>
                                    )}
                                    <span className="inline-flex items-center gap-1">
                                        <Clock size={12} />
                                        {ticket.assignedAdmin ? (
                                            <strong className="text-gray-800">
                                                {ticket.assignedAdmin.name}
                                            </strong>
                                        ) : (
                                            <span className="text-amber-700 font-semibold">
                                                Unassigned
                                            </span>
                                        )}
                                    </span>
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

                            <div className="shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold self-start lg:self-center">
                                <span>Investigate</span>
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
        </div>
    );
}
