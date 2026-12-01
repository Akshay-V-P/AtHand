import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Plus, List, Calendar, MapPin, Clock, History, ArrowRight } from "lucide-react";
import toast from "react-hot-toast";
import { serviceRequestApi } from "../api/serviceRequestApi";
import type { ServiceRequestStatus } from "../dtos/ServiceRequestDTOs";
import { Button } from "@/shared/components/Button";
import { useRealtimeEvents } from "@/shared/hooks/useRealtimeEvents";

type RequestFilterMode = "active" | "open";

interface ActiveServiceRequestsViewProps {
    variant?: "account" | "standalone";
    fromPath: string;
}

const PAGE_LIMIT = 10;

const getStatusBadge = (status: ServiceRequestStatus) => {
    const styles: Record<string, string> = {
        OPEN: "bg-blue-100 text-blue-800",
        QUOTING: "bg-yellow-100 text-yellow-800",
        QUOTE_ACCEPTED: "bg-purple-100 text-purple-800",
        IN_PROGRESS: "bg-orange-100 text-orange-800",
        COMPLETED: "bg-green-100 text-green-800",
        CANCELLED: "bg-red-100 text-red-800",
    };
    return (
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${styles[status] || "bg-gray-100 text-gray-800"}`}>
            {status.replace(/_/g, " ")}
        </span>
    );
};

export default function ActiveServiceRequestsView({
    variant = "account",
    fromPath,
}: ActiveServiceRequestsViewProps) {
    const navigate = useNavigate();
    const [page, setPage] = useState(1);
    const [filterMode, setFilterMode] = useState<RequestFilterMode>("active");

    const requestsQuery = useQuery({
        queryKey: ["customer", "service-requests", filterMode, page],
        queryFn: async () => {
            const response = await serviceRequestApi.getRequests(
                page,
                PAGE_LIMIT,
                undefined,
                filterMode
            );
            return response.data.data;
        },
        placeholderData: keepPreviousData,
    });

    useEffect(() => {
        if (requestsQuery.error) {
            toast.error(
                requestsQuery.error instanceof Error
                    ? requestsQuery.error.message
                    : "Failed to fetch service requests"
            );
        }
    }, [requestsQuery.error]);

    useRealtimeEvents(
        ["service-request:sync", "quote:sync", "order:sync"],
        () => {
            void requestsQuery.refetch();
        },
        () => {
            void requestsQuery.refetch();
        }
    );

    const requests = requestsQuery.data?.data ?? [];
    const total = requestsQuery.data?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
    const isAccount = variant === "account";

    return (
        <div
            className={
                isAccount
                    ? "space-y-6"
                    : "flex-1 bg-gradient-to-br from-[#d4f0ff] via-[#e4f6fb] to-[#f6fbe3] rounded-[2.5rem] p-8 md:p-12 shadow-sm min-h-screen"
            }
        >
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1
                        className={
                            isAccount
                                ? "text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight"
                                : "text-3xl font-bold text-gray-900 tracking-tight flex items-center gap-3"
                        }
                    >
                        {!isAccount && <List className="text-gray-700" size={32} />}
                        My Active Requests
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Track open service requests, incoming quotes, and ongoing repairs.
                    </p>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                    <Link
                        to="/account/service-history"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                        <History size={14} />
                        Service History
                        <ArrowRight size={13} />
                    </Link>

                    <Button
                        onClick={() => navigate("/service-requests/new")}
                        className="flex items-center gap-2 text-xs sm:text-sm"
                    >
                        <Plus size={18} /> New Request
                    </Button>
                </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap">
                <button
                    type="button"
                    onClick={() => {
                        setFilterMode("active");
                        setPage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        filterMode === "active"
                            ? "bg-gray-900 text-white"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                >
                    All Active ({filterMode === "active" ? total : "Open & Booked"})
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setFilterMode("open");
                        setPage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        filterMode === "open"
                            ? "bg-gray-900 text-white"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                >
                    Open / Awaiting Quotes
                </button>
            </div>

            {/* Content */}
            {requestsQuery.isLoading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-900" />
                </div>
            ) : requests.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center shadow-xs">
                    <div className="bg-blue-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                        <List size={28} className="text-blue-500" />
                    </div>
                    <h2 className="text-xl font-bold text-gray-900 mb-2">
                        {filterMode === "open" ? "No Open Requests" : "No Active Requests"}
                    </h2>
                    <p className="text-gray-500 text-sm mb-6 max-w-md mx-auto">
                        {filterMode === "open"
                            ? "You don't have any requests currently awaiting quotes."
                            : "You don't have any ongoing service requests right now. Completed and cancelled jobs are available in Service History."}
                    </p>
                    <div className="flex items-center justify-center gap-3 flex-wrap">
                        <Button onClick={() => navigate("/service-requests/new")}>
                            Create New Request
                        </Button>
                        <Link
                            to="/account/service-history"
                            className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                            View Service History
                        </Link>
                    </div>
                </div>
            ) : (
                <div className="grid gap-4">
                    {requests.map((req) => (
                        <div
                            key={req.id}
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                                navigate(`/service-requests/${req.id}`, {
                                    state: { from: fromPath },
                                })
                            }
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    navigate(`/service-requests/${req.id}`, {
                                        state: { from: fromPath },
                                    });
                                }
                            }}
                            className="bg-white hover:bg-gray-50/40 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4 border border-gray-200"
                        >
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2.5 mb-2">
                                    <h3 className="text-lg font-bold text-gray-900">
                                        {req.title}
                                    </h3>
                                    {getStatusBadge(req.status)}
                                    {req.providerId && (
                                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800">
                                            Direct • {req.targetProvider?.businessName || "Specific Provider"}
                                        </span>
                                    )}
                                </div>
                                <p className="text-gray-600 line-clamp-2 max-w-2xl text-sm mb-3">
                                    {req.description}
                                </p>
                                <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 font-medium">
                                    <div className="flex items-center gap-1">
                                        <MapPin size={14} />
                                        {req.address.area}, {req.address.city}
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <Calendar size={14} />
                                        {new Date(req.createdAt).toLocaleDateString()}
                                    </div>
                                    {req.preferredDate && (
                                        <div className="flex items-center gap-1 text-blue-600 bg-blue-50 px-2 py-1 rounded">
                                            <Clock size={14} />
                                            Preferred: {new Date(req.preferredDate).toLocaleDateString()} {req.preferredTimeSlot}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="hidden md:flex shrink-0">
                                <span className="bg-gray-100 text-gray-700 hover:bg-gray-200 px-4 py-2 rounded-xl text-xs transition-colors font-semibold">
                                    View Details
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Pagination */}
            {!requestsQuery.isLoading && totalPages > 1 && (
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
