import type {
    TicketCategory,
    TicketPriority,
    TicketStatus,
} from "../types/ticket.types";

const STATUS_STYLES: Record<TicketStatus, { label: string; cls: string }> = {
    OPEN: { label: "Open", cls: "bg-blue-100 text-blue-800" },
    WORKING: { label: "Working", cls: "bg-amber-100 text-amber-800" },
    WAITING_ON_USER: {
        label: "Waiting on User",
        cls: "bg-purple-100 text-purple-800",
    },
    RESOLVED: { label: "Resolved", cls: "bg-emerald-100 text-emerald-800" },
    CLOSED: { label: "Closed", cls: "bg-gray-200 text-gray-700" },
};

const PRIORITY_STYLES: Record<TicketPriority, { label: string; cls: string }> =
    {
        LOW: { label: "Low", cls: "bg-slate-100 text-slate-700" },
        MEDIUM: { label: "Medium", cls: "bg-sky-100 text-sky-800" },
        HIGH: { label: "High", cls: "bg-orange-100 text-orange-800" },
        URGENT: { label: "Urgent", cls: "bg-rose-100 text-rose-800" },
    };

const CATEGORY_LABELS: Record<TicketCategory, string> = {
    ORDER: "Order",
    TRANSACTION: "Transaction",
    WALLET: "Wallet",
    PAYMENT: "Payment",
    ACCOUNT: "Account",
    GENERAL: "General",
};

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
    const cfg = STATUS_STYLES[status] ?? {
        label: status,
        cls: "bg-gray-100 text-gray-800",
    };
    return (
        <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${cfg.cls}`}
        >
            {cfg.label}
        </span>
    );
}

export function TicketPriorityBadge({ priority }: { priority: TicketPriority }) {
    const cfg = PRIORITY_STYLES[priority] ?? {
        label: priority,
        cls: "bg-gray-100 text-gray-700",
    };
    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide ${cfg.cls}`}
        >
            {cfg.label}
        </span>
    );
}

export function TicketCategoryBadge({
    category,
}: {
    category: TicketCategory;
}) {
    return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
            {CATEGORY_LABELS[category] ?? category}
        </span>
    );
}
