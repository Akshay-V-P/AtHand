import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
    AlertCircle,
    ArrowLeft,
    CheckCircle2,
    Clock,
    Copy,
    History,
    Image as ImageIcon,
    Loader2,
    Lock,
    Phone,
    PhoneCall,
    PhoneForwarded,
    Shield,
    UserCheck,
    Users,
    X,
} from "lucide-react";
import toast from "react-hot-toast";
import { ChatPanel } from "@/features/chat";
import { useAppSelector } from "@/hooks/storeHook";
import PresignedImage from "@/shared/components/PresignedImage";
import { useRealtimeEvents } from "@/shared/hooks/useRealtimeEvents";
import { ticketApi } from "../api/ticketApi";
import type {
    TicketCallOutcome,
    TicketCallType,
    TicketPriority,
    TicketStatus,
} from "../types/ticket.types";
import {
    TicketCategoryBadge,
    TicketPriorityBadge,
    TicketStatusBadge,
} from "./TicketBadges";

interface TicketDetailWorkspaceProps {
    ticketId: string;
    mode: "USER" | "ADMIN";
    backPath: string;
}

function extractApiError(error: unknown, fallback: string): string {
    if (error && typeof error === "object" && "response" in error) {
        const msg = (
            error as { response?: { data?: { message?: string } } }
        ).response?.data?.message;
        if (msg) return msg;
    }
    return fallback;
}

function getParticipantDisplayName(
    summary: { name?: string; businessName?: string } | undefined,
    role: string,
    fallback: string
): string {
    if (role === "PROVIDER") {
        return summary?.businessName || summary?.name || fallback;
    }
    return summary?.name || fallback;
}

export function TicketDetailWorkspace({
    ticketId,
    mode,
    backPath,
}: TicketDetailWorkspaceProps) {
    const navigate = useNavigate();
    const isAdmin = mode === "ADMIN";
    const authUser = useAppSelector((state) => state.auth.user);
    const adminUser = useAppSelector((state) => state.admin.admin);
    const currentUserId = isAdmin ? adminUser?.id : authUser?.id;

    const [previewImageKey, setPreviewImageKey] = useState<string | null>(null);

    // Admin control states
    const [selectedAdminId, setSelectedAdminId] = useState<string>("");
    const [nextStatus, setNextStatus] = useState<TicketStatus | "">("");
    const [resolutionSummary, setResolutionSummary] = useState<string>("");
    const [internalNoteText, setInternalNoteText] = useState<string>("");
    const [isMutating, setIsMutating] = useState(false);

    // Callback / Call Log states
    const [showCallbackForm, setShowCallbackForm] = useState(false);
    const [callbackPhone, setCallbackPhone] = useState(authUser?.phone || "");
    const [callbackTime, setCallbackTime] = useState("");
    const [callbackNotes, setCallbackNotes] = useState("");

    const [showLogCallForm, setShowLogCallForm] = useState(false);
    const [callTargetRole, setCallTargetRole] = useState<"CUSTOMER" | "PROVIDER">(
        "CUSTOMER"
    );
    const [callPhone, setCallPhone] = useState("");
    const [callType, setCallType] =
        useState<TicketCallType>("OUTBOUND_PHONE");
    const [callOutcome, setCallOutcome] =
        useState<TicketCallOutcome>("COMPLETED");
    const [callDurationMin, setCallDurationMin] = useState("");
    const [callNotes, setCallNotes] = useState("");

    const ticketQuery = useQuery({
        queryKey: ["tickets", "detail", mode, ticketId],
        queryFn: async () => {
            const res = isAdmin
                ? await ticketApi.getAdminTicketById(ticketId)
                : await ticketApi.getTicketById(ticketId);
            return res.data.data;
        },
        enabled: Boolean(ticketId),
    });

    const callLogsQuery = useQuery({
        queryKey: ["tickets", "calls", mode, ticketId],
        queryFn: async () => {
            const res = isAdmin
                ? await ticketApi.getAdminCallLogs(ticketId)
                : await ticketApi.getCallLogs(ticketId);
            return res.data.data;
        },
        enabled: Boolean(ticketId),
    });

    const adminAgentsQuery = useQuery({
        queryKey: ["tickets", "admin", "agents"],
        queryFn: async () => {
            const res = await ticketApi.getAdminAgents();
            return res.data.data;
        },
        enabled: isAdmin,
        staleTime: 60 * 1000,
    });

    useRealtimeEvents<{ ticketId?: string }>(
        ["ticket:sync"],
        (payload) => {
            if (!payload?.ticketId || payload.ticketId === ticketId) {
                void ticketQuery.refetch();
                void callLogsQuery.refetch();
            }
        },
        () => {
            void ticketQuery.refetch();
            void callLogsQuery.refetch();
        },
        Boolean(ticketId)
    );

    const ticket = ticketQuery.data;
    const callLogs = callLogsQuery.data ?? [];
    const adminAgents = adminAgentsQuery.data ?? [];

    const copyPhone = async (phone: string) => {
        try {
            await navigator.clipboard.writeText(phone);
            toast.success("Phone number copied");
        } catch {
            toast.error("Unable to copy phone number");
        }
    };

    const handleAssignAdmin = async (targetAdminId: string) => {
        if (!targetAdminId || !ticket) return;
        try {
            setIsMutating(true);
            await ticketApi.assignTicket(ticket.id, targetAdminId);
            toast.success("Ticket assigned successfully");
            await ticketQuery.refetch();
        } catch (err) {
            toast.error(extractApiError(err, "Failed to assign ticket"));
        } finally {
            setIsMutating(false);
        }
    };

    const handleAdminStatusUpdate = async () => {
        if (!ticket) return;
        const targetStatus = (nextStatus || ticket.status) as TicketStatus;
        try {
            setIsMutating(true);
            await ticketApi.updateStatusByAdmin(ticket.id, {
                status: targetStatus,
                resolutionSummary: resolutionSummary.trim() || undefined,
            });
            toast.success(`Ticket moved to ${targetStatus.replace(/_/g, " ")}`);
            setNextStatus("");
            await ticketQuery.refetch();
        } catch (err) {
            toast.error(extractApiError(err, "Failed to update status"));
        } finally {
            setIsMutating(false);
        }
    };

    const handlePriorityChange = async (priority: TicketPriority) => {
        if (!ticket) return;
        try {
            setIsMutating(true);
            await ticketApi.updatePriority(ticket.id, priority);
            toast.success(`Priority updated to ${priority}`);
            await ticketQuery.refetch();
        } catch (err) {
            toast.error(extractApiError(err, "Failed to update priority"));
        } finally {
            setIsMutating(false);
        }
    };

    const handleToggleMediation = async () => {
        if (!ticket) return;
        try {
            setIsMutating(true);
            await ticketApi.toggleMediation(
                ticket.id,
                !ticket.includeCounterpartyInChat
            );
            toast.success(
                !ticket.includeCounterpartyInChat
                    ? "Counterparty added to dispute chat"
                    : "Counterparty removed from dispute chat"
            );
            await ticketQuery.refetch();
        } catch (err) {
            toast.error(extractApiError(err, "Failed to update mediation"));
        } finally {
            setIsMutating(false);
        }
    };

    const handleAddInternalNote = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!ticket || !internalNoteText.trim()) return;
        try {
            setIsMutating(true);
            await ticketApi.addInternalNote(ticket.id, internalNoteText.trim());
            setInternalNoteText("");
            toast.success("Internal note saved");
            await ticketQuery.refetch();
        } catch (err) {
            toast.error(extractApiError(err, "Failed to save internal note"));
        } finally {
            setIsMutating(false);
        }
    };

    const handleUserStatusAction = async (
        targetStatus: TicketStatus,
        reason?: string
    ) => {
        if (!ticket) return;
        try {
            setIsMutating(true);
            await ticketApi.updateStatusByUser(ticket.id, {
                status: targetStatus,
                reason,
            });
            toast.success(
                targetStatus === "CLOSED"
                    ? "Ticket confirmed and closed"
                    : "Ticket reopened"
            );
            await ticketQuery.refetch();
        } catch (err) {
            toast.error(extractApiError(err, "Failed to update ticket"));
        } finally {
            setIsMutating(false);
        }
    };

    const handleRequestCallback = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!ticket || !callbackPhone.trim()) {
            toast.error("Please enter a phone number");
            return;
        }
        try {
            setIsMutating(true);
            await ticketApi.requestCallback(ticket.id, {
                phoneNumber: callbackPhone.trim(),
                preferredTime: callbackTime.trim() || undefined,
                notes: callbackNotes.trim() || undefined,
            });
            toast.success("Callback request sent to support");
            setShowCallbackForm(false);
            setCallbackTime("");
            setCallbackNotes("");
            await Promise.all([ticketQuery.refetch(), callLogsQuery.refetch()]);
        } catch (err) {
            toast.error(extractApiError(err, "Failed to request callback"));
        } finally {
            setIsMutating(false);
        }
    };

    const handleLogPhoneCall = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!ticket) return;
        const resolvedPhone =
            callPhone.trim() ||
            (callTargetRole ===
            (ticket.reporterRole === "CUSTOMER" ? "CUSTOMER" : "PROVIDER")
                ? ticket.reporter?.phone
                : ticket.counterparty?.phone) ||
            "";
        if (!resolvedPhone) {
            toast.error("Phone number is required");
            return;
        }
        try {
            setIsMutating(true);
            const mins = Number(callDurationMin);
            await ticketApi.logPhoneCall(ticket.id, {
                targetRole: callTargetRole,
                phoneNumber: resolvedPhone,
                callType,
                outcome: callOutcome,
                durationSeconds:
                    !Number.isNaN(mins) && mins > 0
                        ? Math.round(mins * 60)
                        : undefined,
                notes: callNotes.trim() || undefined,
            });
            toast.success("Phone call logged");
            setShowLogCallForm(false);
            setCallDurationMin("");
            setCallNotes("");
            await Promise.all([ticketQuery.refetch(), callLogsQuery.refetch()]);
        } catch (err) {
            toast.error(extractApiError(err, "Failed to log phone call"));
        } finally {
            setIsMutating(false);
        }
    };

    if (ticketQuery.isLoading) {
        return (
            <div className="flex justify-center items-center py-24">
                <Loader2 className="w-9 h-9 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!ticket) {
        return (
            <div className="max-w-xl mx-auto py-16 text-center space-y-3">
                <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
                <h2 className="text-lg font-bold text-gray-900">
                    Ticket not found or inaccessible
                </h2>
                <button
                    type="button"
                    onClick={() => navigate(backPath)}
                    className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold cursor-pointer"
                >
                    Back to Tickets
                </button>
            </div>
        );
    }

    const snapshotEntries = Object.entries(ticket.referenceSnapshot ?? {}).filter(
        ([, val]) => val !== undefined && val !== null && val !== ""
    );

    const reporterPhone = ticket.reporter?.phone;
    const counterpartyPhone = ticket.counterparty?.phone;
    const counterpartyRole =
        ticket.reporterRole === "CUSTOMER" ? "PROVIDER" : "CUSTOMER";
    const reporterDisplayName = getParticipantDisplayName(
        ticket.reporter,
        ticket.reporterRole,
        ticket.reporterRole
    );
    const counterpartyDisplayName = getParticipantDisplayName(
        ticket.counterparty,
        counterpartyRole,
        counterpartyRole === "PROVIDER" ? "Provider" : "Customer"
    );
    const activeStatusValue = (nextStatus || ticket.status) as TicketStatus;
    const effectiveAdminId =
        selectedAdminId || ticket.assignedAdminId || "";

    return (
        <div className="space-y-6">
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => navigate(backPath)}
                        className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 cursor-pointer"
                        title="Back"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-gray-900 text-white text-xs font-extrabold tracking-wide">
                                #{ticket.ticketNumber}
                            </span>
                            <TicketStatusBadge status={ticket.status} />
                            <TicketCategoryBadge category={ticket.category} />
                            <TicketPriorityBadge priority={ticket.priority} />
                        </div>
                        <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-1">
                            {ticket.subject}
                        </h1>
                    </div>
                </div>
            </div>

            {/* Split Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN: Context, Controls, Phone/Call & Timeline */}
                <div className="lg:col-span-7 space-y-5">
                    {/* Resolution Banner */}
                    {(ticket.status === "RESOLVED" ||
                        ticket.status === "CLOSED") && (
                        <div
                            className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                ticket.status === "RESOLVED"
                                    ? "bg-emerald-50 border-emerald-200"
                                    : "bg-gray-100 border-gray-200"
                            }`}
                        >
                            <div className="flex items-start gap-3">
                                {ticket.status === "RESOLVED" ? (
                                    <CheckCircle2
                                        size={20}
                                        className="text-emerald-600 shrink-0 mt-0.5"
                                    />
                                ) : (
                                    <Lock
                                        size={18}
                                        className="text-gray-600 shrink-0 mt-0.5"
                                    />
                                )}
                                <div>
                                    <p className="text-xs font-extrabold uppercase tracking-wider text-gray-900">
                                        {ticket.status === "RESOLVED"
                                            ? "Marked as Resolved"
                                            : "Ticket Closed"}
                                    </p>
                                    {ticket.resolutionSummary && (
                                        <p className="text-xs text-gray-700 mt-1">
                                            {ticket.resolutionSummary}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {!isAdmin &&
                                ticket.status === "RESOLVED" &&
                                ticket.reporterId === currentUserId && (
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            disabled={isMutating}
                                            onClick={() =>
                                                void handleUserStatusAction(
                                                    "OPEN",
                                                    "Issue not yet resolved"
                                                )
                                            }
                                            className="px-3 py-1.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 cursor-pointer"
                                        >
                                            Reopen
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isMutating}
                                            onClick={() =>
                                                void handleUserStatusAction(
                                                    "CLOSED",
                                                    "Resolution confirmed by reporter"
                                                )
                                            }
                                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer"
                                        >
                                            Confirm & Close
                                        </button>
                                    </div>
                                )}
                        </div>
                    )}

                    {/* Issue Description & Evidence */}
                    <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-2xs space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
                            <div className="text-xs text-gray-500">
                                Raised by{" "}
                                <strong className="text-gray-900">
                                    {reporterDisplayName}
                                </strong>{" "}
                                ({ticket.reporterRole})
                            </div>
                            {ticket.createdAt && (
                                <span className="text-xs text-gray-400">
                                    {new Date(ticket.createdAt).toLocaleString()}
                                </span>
                            )}
                        </div>

                        <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                            {ticket.description}
                        </p>

                        {ticket.attachments.length > 0 && (
                            <div className="pt-2 space-y-2">
                                <span className="text-xs font-bold text-gray-600 inline-flex items-center gap-1.5">
                                    <ImageIcon size={14} />
                                    Evidence Attachments ({ticket.attachments.length})
                                </span>
                                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                                    {ticket.attachments.map((key) => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => setPreviewImageKey(key)}
                                            className="w-20 h-20 rounded-xl overflow-hidden border border-gray-200 shrink-0 cursor-pointer hover:border-blue-500"
                                        >
                                            <PresignedImage
                                                src={key}
                                                alt="Ticket evidence"
                                                className="w-full h-full object-cover"
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Linked Resource Snapshot */}
                    {snapshotEntries.length > 0 && (
                        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-2xs space-y-3">
                            <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                                <h3 className="text-sm font-bold text-gray-900">
                                    Linked Context Details
                                </h3>
                                {ticket.referenceLabel && (
                                    <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                                        {ticket.referenceLabel}
                                    </span>
                                )}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                                {snapshotEntries.map(([key, value]) => (
                                    <div
                                        key={key}
                                        className="bg-gray-50 rounded-xl p-2.5 border border-gray-100"
                                    >
                                        <span className="text-[10px] font-bold text-gray-400 uppercase block">
                                            {key.replace(/([A-Z])/g, " $1")}
                                        </span>
                                        <span className="font-semibold text-gray-800 break-words">
                                            {String(value)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Phone & Callback Communication Panel */}
                    <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-2xs space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2">
                                <PhoneCall size={17} className="text-blue-600" />
                                <h3 className="text-sm font-bold text-gray-900">
                                    Phone & Callback Communication
                                </h3>
                            </div>

                            {ticket.status !== "CLOSED" &&
                                (isAdmin ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowLogCallForm((v) => !v);
                                            if (!callPhone && reporterPhone) {
                                                setCallPhone(reporterPhone);
                                            }
                                        }}
                                        className="px-3 py-1.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                                    >
                                        <PhoneForwarded size={13} />
                                        Log Phone Call
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowCallbackForm((v) => !v)
                                        }
                                        className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                                    >
                                        <PhoneForwarded size={13} />
                                        Request Callback
                                    </button>
                                ))}
                        </div>

                        {/* Phone Numbers Directory (Admin Only) */}
                        {isAdmin ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <span className="text-[10px] font-bold uppercase text-gray-400 block">
                                            {ticket.reporterRole} Phone
                                        </span>
                                        <p className="text-xs font-bold text-gray-900 truncate">
                                            {reporterDisplayName}
                                        </p>
                                        <p className="text-xs text-gray-600 font-mono">
                                            {reporterPhone || "Not provided"}
                                        </p>
                                    </div>
                                    {reporterPhone && (
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    void copyPhone(
                                                        reporterPhone
                                                    )
                                                }
                                                className="p-2 rounded-lg bg-white border border-gray-200 text-gray-600 hover:text-gray-900 cursor-pointer"
                                                title="Copy phone"
                                            >
                                                <Copy size={13} />
                                            </button>
                                            <a
                                                href={`tel:${reporterPhone}`}
                                                className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                                                title={`Call ${reporterPhone}`}
                                            >
                                                <Phone size={13} />
                                            </a>
                                        </div>
                                    )}
                                </div>

                                {ticket.counterparty && (
                                    <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-bold uppercase text-gray-400 block">
                                                {counterpartyRole === "PROVIDER"
                                                    ? "Provider"
                                                    : "Customer"}{" "}
                                                Phone
                                            </span>
                                            <p className="text-xs font-bold text-gray-900 truncate">
                                                {counterpartyDisplayName}
                                            </p>
                                            <p className="text-xs text-gray-600 font-mono">
                                                {counterpartyPhone ||
                                                    "Not provided"}
                                            </p>
                                        </div>
                                        {counterpartyPhone && (
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void copyPhone(
                                                            counterpartyPhone
                                                        )
                                                    }
                                                    className="p-2 rounded-lg bg-white border border-gray-200 text-gray-600 hover:text-gray-900 cursor-pointer"
                                                    title="Copy phone"
                                                >
                                                    <Copy size={13} />
                                                </button>
                                                <a
                                                    href={`tel:${counterpartyPhone}`}
                                                    className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                                                    title={`Call ${counterpartyPhone}`}
                                                >
                                                    <Phone size={13} />
                                                </a>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <p className="text-xs text-gray-500">
                                Need a call from support? Submit a callback request with your preferred time and our team will reach out to you.
                            </p>
                        )}

                        {/* Request Callback Form (Customer / Provider) */}
                        {!isAdmin && showCallbackForm && (
                            <form
                                onSubmit={handleRequestCallback}
                                className="bg-blue-50/60 border border-blue-100 rounded-xl p-3.5 space-y-3"
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                                            Your Phone Number
                                        </label>
                                        <input
                                            type="tel"
                                            value={callbackPhone}
                                            onChange={(e) =>
                                                setCallbackPhone(e.target.value)
                                            }
                                            placeholder="+91 9876543210"
                                            required
                                            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                                            Preferred Time (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={callbackTime}
                                            onChange={(e) =>
                                                setCallbackTime(e.target.value)
                                            }
                                            placeholder="e.g. Today 3 PM - 5 PM"
                                            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs outline-none"
                                        />
                                    </div>
                                </div>
                                <input
                                    type="text"
                                    value={callbackNotes}
                                    onChange={(e) =>
                                        setCallbackNotes(e.target.value)
                                    }
                                    placeholder="Reason or topic for the call (optional)"
                                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs outline-none"
                                />
                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowCallbackForm(false)}
                                        className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isMutating}
                                        className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                    >
                                        Submit Request
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* Admin Log Phone Call Form */}
                        {isAdmin && showLogCallForm && (
                            <form
                                onSubmit={handleLogPhoneCall}
                                className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3"
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                                            Entity Called
                                        </label>
                                        <select
                                            value={callTargetRole}
                                            onChange={(e) => {
                                                const role = e.target
                                                    .value as
                                                    | "CUSTOMER"
                                                    | "PROVIDER";
                                                setCallTargetRole(role);
                                                const targetPhone =
                                                    role ===
                                                    (ticket.reporterRole ===
                                                    "CUSTOMER"
                                                        ? "CUSTOMER"
                                                        : "PROVIDER")
                                                        ? reporterPhone
                                                        : counterpartyPhone;
                                                if (targetPhone) {
                                                    setCallPhone(targetPhone);
                                                }
                                            }}
                                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs outline-none"
                                        >
                                            <option value="CUSTOMER">
                                                Customer
                                            </option>
                                            <option value="PROVIDER">
                                                Provider
                                            </option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                                            Phone Number
                                        </label>
                                        <input
                                            type="tel"
                                            value={callPhone}
                                            onChange={(e) =>
                                                setCallPhone(e.target.value)
                                            }
                                            placeholder="+91..."
                                            required
                                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                                            Call Type
                                        </label>
                                        <select
                                            value={callType}
                                            onChange={(e) =>
                                                setCallType(
                                                    e.target
                                                        .value as TicketCallType
                                                )
                                            }
                                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs outline-none"
                                        >
                                            <option value="OUTBOUND_PHONE">
                                                Outbound Call
                                            </option>
                                            <option value="INBOUND_PHONE">
                                                Inbound Call
                                            </option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                                            Outcome
                                        </label>
                                        <select
                                            value={callOutcome}
                                            onChange={(e) =>
                                                setCallOutcome(
                                                    e.target
                                                        .value as TicketCallOutcome
                                                )
                                            }
                                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs outline-none"
                                        >
                                            <option value="COMPLETED">
                                                Completed
                                            </option>
                                            <option value="CONNECTED">
                                                Connected
                                            </option>
                                            <option value="NO_ANSWER">
                                                No Answer
                                            </option>
                                        </select>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <input
                                        type="number"
                                        min="0"
                                        value={callDurationMin}
                                        onChange={(e) =>
                                            setCallDurationMin(e.target.value)
                                        }
                                        placeholder="Duration (mins)"
                                        className="bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs outline-none"
                                    />
                                    <input
                                        type="text"
                                        value={callNotes}
                                        onChange={(e) =>
                                            setCallNotes(e.target.value)
                                        }
                                        placeholder="Call summary notes..."
                                        className="sm:col-span-2 bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs outline-none"
                                    />
                                </div>
                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowLogCallForm(false)}
                                        className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isMutating}
                                        className="px-4 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                    >
                                        Save Call Log
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* Call History */}
                        {callLogs.length > 0 && (
                            <div className="space-y-2 pt-1">
                                <span className="text-[11px] font-bold uppercase text-gray-400 block">
                                    Call & Callback Log ({callLogs.length})
                                </span>
                                <div className="space-y-2 max-h-48 overflow-y-auto">
                                    {callLogs.map((log) => (
                                        <div
                                            key={log.id}
                                            className="p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs flex items-start justify-between gap-3"
                                        >
                                            <div>
                                                <p className="font-bold text-gray-800">
                                                    {log.callType.replace(
                                                        /_/g,
                                                        " "
                                                    )}
                                                    {log.phoneNumber
                                                        ? ` • ${log.phoneNumber}`
                                                        : ""}
                                                </p>
                                                <p className="text-[11px] text-gray-500">
                                                    Outcome: {log.outcome}
                                                    {log.preferredTime
                                                        ? ` • Preferred: ${log.preferredTime}`
                                                        : ""}
                                                    {typeof log.durationSeconds ===
                                                    "number"
                                                        ? ` • ${Math.max(
                                                              1,
                                                              Math.round(
                                                                  log.durationSeconds /
                                                                      60
                                                              )
                                                          )}m`
                                                        : ""}
                                                </p>
                                                {log.notes && (
                                                    <p className="text-[11px] text-gray-700 italic mt-0.5">
                                                        "{log.notes}"
                                                    </p>
                                                )}
                                            </div>
                                            <span className="text-[10px] text-gray-400 shrink-0">
                                                {new Date(
                                                    log.createdAt
                                                ).toLocaleDateString()}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Admin Controls */}
                    {isAdmin && (
                        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-2xs space-y-5">
                            <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                                <Shield size={17} className="text-indigo-600" />
                                <h3 className="text-sm font-bold text-gray-900">
                                    Admin Workflow & Assignment
                                </h3>
                            </div>

                            {/* Assignment */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-700 block">
                                    Assigned Admin
                                </label>
                                <div className="flex flex-wrap items-center gap-2">
                                    <select
                                        value={effectiveAdminId}
                                        onChange={(e) =>
                                            setSelectedAdminId(e.target.value)
                                        }
                                        className="flex-1 min-w-[180px] bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none"
                                    >
                                        <option value="">Unassigned</option>
                                        {adminAgents.map((agent) => (
                                            <option
                                                key={agent.id}
                                                value={agent.id}
                                            >
                                                {agent.name} ({agent.email})
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        disabled={
                                            isMutating || !effectiveAdminId
                                        }
                                        onClick={() =>
                                            void handleAssignAdmin(
                                                effectiveAdminId
                                            )
                                        }
                                        className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                    >
                                        Assign
                                    </button>
                                    {currentUserId &&
                                        ticket.assignedAdminId !==
                                            currentUserId && (
                                            <button
                                                type="button"
                                                disabled={isMutating}
                                                onClick={() =>
                                                    void handleAssignAdmin(
                                                        currentUserId
                                                    )
                                                }
                                                className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <UserCheck size={14} />
                                                Assign to Me
                                            </button>
                                        )}
                                </div>
                            </div>

                            {/* Status & Resolution + Priority */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-700 block">
                                        Ticket Status
                                    </label>
                                    <select
                                        value={activeStatusValue}
                                        onChange={(e) =>
                                            setNextStatus(
                                                e.target.value as TicketStatus
                                            )
                                        }
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none"
                                    >
                                        <option value="OPEN">Open</option>
                                        <option value="WORKING">Working</option>
                                        <option value="WAITING_ON_USER">
                                            Waiting on User
                                        </option>
                                        <option value="RESOLVED">
                                            Resolved
                                        </option>
                                        <option value="CLOSED">Closed</option>
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-700 block">
                                        Priority
                                    </label>
                                    <select
                                        value={ticket.priority}
                                        disabled={isMutating}
                                        onChange={(e) =>
                                            void handlePriorityChange(
                                                e.target.value as TicketPriority
                                            )
                                        }
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none"
                                    >
                                        <option value="LOW">Low</option>
                                        <option value="MEDIUM">Medium</option>
                                        <option value="HIGH">High</option>
                                        <option value="URGENT">Urgent</option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-700 block">
                                    Resolution Summary / Status Note (Visible to Reporter)
                                </label>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                        type="text"
                                        value={resolutionSummary}
                                        onChange={(e) =>
                                            setResolutionSummary(e.target.value)
                                        }
                                        placeholder="Optional resolution summary or update note..."
                                        className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none"
                                    />
                                    <button
                                        type="button"
                                        disabled={isMutating}
                                        onClick={() =>
                                            void handleAdminStatusUpdate()
                                        }
                                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                                    >
                                        Update Status
                                    </button>
                                </div>
                            </div>

                            {/* 3-Way Mediation Toggle */}
                            {ticket.counterpartyUserId && (
                                <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <Users
                                            size={16}
                                            className="text-indigo-600 shrink-0"
                                        />
                                        <div>
                                            <p className="text-xs font-bold text-gray-900">
                                                3-Way Dispute Mediation Chat
                                            </p>
                                            <p className="text-[11px] text-gray-500">
                                                Include{" "}
                                                {counterpartyDisplayName}{" "}
                                                in the dispute chat thread
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={isMutating}
                                        onClick={() =>
                                            void handleToggleMediation()
                                        }
                                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                                            ticket.includeCounterpartyInChat
                                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                                        }`}
                                    >
                                        {ticket.includeCounterpartyInChat
                                            ? "Included (Remove)"
                                            : "Add to Chat"}
                                    </button>
                                </div>
                            )}

                            {/* Internal Admin Notes */}
                            <div className="pt-3 border-t border-gray-100 space-y-3">
                                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                                    Internal Admin Notes (Private)
                                </h4>
                                <form
                                    onSubmit={handleAddInternalNote}
                                    className="flex gap-2"
                                >
                                    <input
                                        type="text"
                                        value={internalNoteText}
                                        onChange={(e) =>
                                            setInternalNoteText(e.target.value)
                                        }
                                        placeholder="Add an internal investigation note for admins..."
                                        className="flex-1 bg-amber-50/60 border border-amber-200 rounded-xl px-3 py-2 text-xs outline-none"
                                    />
                                    <button
                                        type="submit"
                                        disabled={
                                            isMutating ||
                                            !internalNoteText.trim()
                                        }
                                        className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                    >
                                        Save Note
                                    </button>
                                </form>
                                {(ticket.internalNotes ?? []).length > 0 && (
                                    <div className="space-y-2 max-h-44 overflow-y-auto">
                                        {ticket.internalNotes!.map(
                                            (note, idx) => (
                                                <div
                                                    key={note.id || idx}
                                                    className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-2.5 text-xs"
                                                >
                                                    <div className="flex justify-between text-[10px] text-amber-800 font-bold mb-0.5">
                                                        <span>
                                                            {note.authorName ||
                                                                "Admin"}
                                                        </span>
                                                        <span>
                                                            {new Date(
                                                                note.createdAt
                                                            ).toLocaleString()}
                                                        </span>
                                                    </div>
                                                    <p className="text-gray-800">
                                                        {note.content}
                                                    </p>
                                                </div>
                                            )
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Activity Timeline */}
                    <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-2xs space-y-3">
                        <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
                            <History size={16} className="text-gray-600" />
                            <h3 className="text-sm font-bold text-gray-900">
                                Ticket Activity Timeline
                            </h3>
                        </div>
                        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                            {[...(ticket.activities ?? [])]
                                .reverse()
                                .map((act, idx) => (
                                    <div
                                        key={act.id || idx}
                                        className="flex items-start gap-2.5 text-xs"
                                    >
                                        <Clock
                                            size={13}
                                            className="text-gray-400 shrink-0 mt-0.5"
                                        />
                                        <div className="flex-1">
                                            <p className="text-gray-800 font-medium">
                                                {act.message}
                                            </p>
                                            <p className="text-[10px] text-gray-400">
                                                {act.actorName || act.actorRole}{" "}
                                                •{" "}
                                                {new Date(
                                                    act.createdAt
                                                ).toLocaleString()}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                        </div>
                    </div>
                </div>

                {/* RIGHT COLUMN: Reusable DISPUTE ChatPanel */}
                <div className="lg:col-span-5 lg:sticky lg:top-6">
                    <ChatPanel
                        contextType="DISPUTE"
                        contextId={ticket.id}
                        title={`Ticket #${ticket.ticketNumber}`}
                        subtitle={
                            ticket.includeCounterpartyInChat
                                ? "3-Way Mediation Chat"
                                : ticket.assignedAdmin
                                ? `Support • ${ticket.assignedAdmin.name}`
                                : "AtHand Support Chat"
                        }
                        className="h-[600px] lg:h-[740px] rounded-2xl border border-gray-200/80 shadow-xs"
                    />
                </div>
            </div>

            {/* Evidence Image Preview Lightbox */}
            {previewImageKey && (
                <div
                    className="fixed inset-0 z-120 bg-black/80 flex items-center justify-center p-4 cursor-pointer"
                    onClick={() => setPreviewImageKey(null)}
                >
                    <div
                        className="relative max-w-3xl max-h-[85vh]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setPreviewImageKey(null)}
                            className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-gray-900 shadow-lg flex items-center justify-center cursor-pointer z-10"
                        >
                            <X size={16} />
                        </button>
                        <PresignedImage
                            src={previewImageKey}
                            alt="Evidence preview"
                            className="max-h-[80vh] w-auto rounded-2xl object-contain"
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
