import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, Loader2, X } from "lucide-react";
import toast from "react-hot-toast";
import { uploadFileToS3 } from "@/services/imageService";
import { Modal } from "@/shared/components/Modal";
import { ticketApi } from "../api/ticketApi";
import type {
    Ticket,
    TicketCategory,
    TicketPriority,
    TicketReporterRole,
} from "../types/ticket.types";

interface CreateTicketModalProps {
    isOpen: boolean;
    onClose: () => void;
    reporterRole: TicketReporterRole;
    defaultCategory?: TicketCategory;
    defaultReferenceId?: string;
    defaultSubject?: string;
    onCreated?: (ticket: Ticket) => void;
}

const CATEGORY_OPTIONS: Array<{
    value: TicketCategory;
    label: string;
    hint: string;
}> = [
    {
        value: "ORDER",
        label: "Order Dispute / Issue",
        hint: "Quality, delay, billing, or repair issue on an order",
    },
    {
        value: "PAYMENT",
        label: "Payment Issue",
        hint: "Failed charge, double debit, or Razorpay status",
    },
    {
        value: "TRANSACTION",
        label: "Wallet Transaction",
        hint: "Specific credit/debit entry or payout discrepancy",
    },
    {
        value: "WALLET",
        label: "Wallet & Balance",
        hint: "Wallet status, balance, or top-up concern",
    },
    {
        value: "ACCOUNT",
        label: "Account & Verification",
        hint: "Profile, verification documents, or access issue",
    },
    {
        value: "GENERAL",
        label: "General Inquiry",
        hint: "Any other question, feedback, or platform support",
    },
];

const PRIORITY_OPTIONS: Array<{ value: TicketPriority; label: string }> = [
    { value: "LOW", label: "Low" },
    { value: "MEDIUM", label: "Medium" },
    { value: "HIGH", label: "High" },
    { value: "URGENT", label: "Urgent" },
];

const LINKABLE_CATEGORIES = new Set<TicketCategory>([
    "ORDER",
    "PAYMENT",
    "TRANSACTION",
    "WALLET",
]);

export function CreateTicketModal({
    isOpen,
    onClose,
    reporterRole,
    defaultCategory = "ORDER",
    defaultReferenceId = "",
    defaultSubject = "",
    onCreated,
}: CreateTicketModalProps) {
    const [category, setCategory] = useState<TicketCategory>(defaultCategory);
    const [referenceId, setReferenceId] = useState<string>(defaultReferenceId);
    const [priority, setPriority] = useState<TicketPriority>("MEDIUM");
    const [subject, setSubject] = useState<string>(defaultSubject);
    const [description, setDescription] = useState<string>("");
    const [attachmentKeys, setAttachmentKeys] = useState<string[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const needsLinkable = LINKABLE_CATEGORIES.has(category);

    const linkableQuery = useQuery({
        queryKey: ["tickets", "linkable", category, reporterRole],
        queryFn: async () => {
            const res = await ticketApi.getLinkableResources(
                category,
                reporterRole
            );
            return res.data.data;
        },
        enabled: isOpen && needsLinkable,
        staleTime: 30 * 1000,
    });

    const handleCategoryChange = (nextCategory: TicketCategory) => {
        setCategory(nextCategory);
        setReferenceId("");
    };

    const handleUploadAttachment = async (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const files = Array.from(e.target.files || []);
        e.target.value = "";
        if (files.length === 0) return;

        const remaining = 5 - attachmentKeys.length;
        if (remaining <= 0) {
            toast.error("Maximum 5 evidence images allowed");
            return;
        }

        try {
            setIsUploading(true);
            const uploaded = await Promise.all(
                files
                    .slice(0, remaining)
                    .map((file) => uploadFileToS3(file, "/tickets/upload-url"))
            );
            setAttachmentKeys((prev) => [...prev, ...uploaded]);
            toast.success("Evidence image uploaded");
        } catch {
            toast.error("Failed to upload image");
        } finally {
            setIsUploading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (subject.trim().length < 4) {
            toast.error("Subject must be at least 4 characters");
            return;
        }
        if (description.trim().length < 10) {
            toast.error("Please enter at least 10 characters in description");
            return;
        }

        try {
            setIsSubmitting(true);
            const res = await ticketApi.createTicket({
                reporterRole,
                category,
                referenceId: referenceId.trim() || undefined,
                subject: subject.trim(),
                description: description.trim(),
                attachments: attachmentKeys,
                priority,
            });
            if (res.data.success) {
                toast.success(
                    `Ticket #${res.data.data.ticketNumber} created successfully`
                );
                onCreated?.(res.data.data);
                onClose();
            }
        } catch (error: unknown) {
            const responseMessage =
                error && typeof error === "object" && "response" in error
                    ? (error as { response?: { data?: { message?: string } } })
                          .response?.data?.message
                    : undefined;
            toast.error(responseMessage || "Failed to create support ticket");
        } finally {
            setIsSubmitting(false);
        }
    };

    const linkableItems = linkableQuery.data ?? [];

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Raise Support / Dispute Ticket"
            maxWidth="max-w-xl"
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                        Ticket Category
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {CATEGORY_OPTIONS.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => handleCategoryChange(opt.value)}
                                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                    category === opt.value
                                        ? "border-gray-900 bg-gray-900 text-white shadow-2xs"
                                        : "border-gray-200 bg-gray-50/70 text-gray-700 hover:bg-gray-100"
                                }`}
                            >
                                <p className="text-xs font-bold">{opt.label}</p>
                            </button>
                        ))}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1.5">
                        {
                            CATEGORY_OPTIONS.find((c) => c.value === category)
                                ?.hint
                        }
                    </p>
                </div>

                {needsLinkable && (
                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">
                            Link Specific {category.toLowerCase()} (Optional)
                        </label>
                        <select
                            value={referenceId}
                            onChange={(e) => setReferenceId(e.target.value)}
                            disabled={linkableQuery.isLoading}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-xs text-gray-800 outline-none focus:ring-2 focus:ring-blue-100"
                        >
                            <option value="">
                                {linkableQuery.isLoading
                                    ? "Loading your records..."
                                    : `Select a ${category.toLowerCase()} (optional)`}
                            </option>
                            {defaultReferenceId &&
                                !linkableItems.some(
                                    (item) => item.id === defaultReferenceId
                                ) && (
                                    <option value={defaultReferenceId}>
                                        Selected Reference ({defaultReferenceId.slice(-6)})
                                    </option>
                                )}
                            {linkableItems.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.label} — {item.subtitle}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-gray-700 mb-1">
                            Subject
                        </label>
                        <input
                            type="text"
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            placeholder="Brief summary of the issue"
                            maxLength={160}
                            required
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm outline-none focus:bg-white focus:ring-2 focus:ring-blue-100"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">
                            Priority
                        </label>
                        <select
                            value={priority}
                            onChange={(e) =>
                                setPriority(e.target.value as TicketPriority)
                            }
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-xs sm:text-sm outline-none focus:bg-white focus:ring-2 focus:ring-blue-100"
                        >
                            {PRIORITY_OPTIONS.map((p) => (
                                <option key={p.value} value={p.value}>
                                    {p.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                        Detailed Description
                    </label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={4}
                        maxLength={4000}
                        required
                        placeholder="Describe what happened, expected outcome, and any relevant details..."
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs sm:text-sm outline-none focus:bg-white focus:ring-2 focus:ring-blue-100"
                    />
                </div>

                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-gray-700">
                            Evidence Screenshots / Photos (Optional)
                        </label>
                        <label className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer inline-flex items-center gap-1">
                            {isUploading ? (
                                <Loader2 size={14} className="animate-spin" />
                            ) : (
                                <ImagePlus size={14} />
                            )}
                            {isUploading ? "Uploading..." : "Add Photos"}
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                multiple
                                onChange={handleUploadAttachment}
                                className="hidden"
                                disabled={isUploading}
                            />
                        </label>
                    </div>

                    {attachmentKeys.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {attachmentKeys.map((key, idx) => (
                                <span
                                    key={key}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 text-xs text-gray-700 border border-gray-200"
                                >
                                    <span>Evidence #{idx + 1}</span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setAttachmentKeys((prev) =>
                                                prev.filter((k) => k !== key)
                                            )
                                        }
                                        className="text-gray-400 hover:text-red-500 cursor-pointer"
                                    >
                                        <X size={12} />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting || isUploading}
                        className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-gray-900 hover:bg-black cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                        {isSubmitting && (
                            <Loader2 size={13} className="animate-spin" />
                        )}
                        Submit Ticket
                    </button>
                </div>
            </form>
        </Modal>
    );
}
