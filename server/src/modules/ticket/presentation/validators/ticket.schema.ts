import { z } from "zod";
import { TicketCallOutcome } from "../../domain/enums/TicketCallOutcome";
import { TicketCallType } from "../../domain/enums/TicketCallType";
import { TicketCategory } from "../../domain/enums/TicketCategory";
import { TicketPriority } from "../../domain/enums/TicketPriority";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { TicketStatus } from "../../domain/enums/TicketStatus";

export const createTicketSchema = z.object({
    reporterRole: z
        .enum([TicketReporterRole.CUSTOMER, TicketReporterRole.PROVIDER])
        .optional()
        .default(TicketReporterRole.CUSTOMER),
    category: z.enum([
        TicketCategory.ORDER,
        TicketCategory.TRANSACTION,
        TicketCategory.WALLET,
        TicketCategory.PAYMENT,
        TicketCategory.ACCOUNT,
        TicketCategory.GENERAL,
    ]),
    referenceId: z.string().trim().optional(),
    subject: z
        .string()
        .trim()
        .min(4, "Subject must be at least 4 characters")
        .max(160, "Subject must be 160 characters or fewer"),
    description: z
        .string()
        .trim()
        .min(10, "Please provide at least 10 characters describing your issue")
        .max(4000, "Description is too long"),
    attachments: z.array(z.string().min(1)).max(5).optional().default([]),
    priority: z
        .enum([
            TicketPriority.LOW,
            TicketPriority.MEDIUM,
            TicketPriority.HIGH,
            TicketPriority.URGENT,
        ])
        .optional()
        .default(TicketPriority.MEDIUM),
});

export const assignTicketSchema = z.object({
    assignedAdminId: z.string().trim().min(1, "Assigned admin ID is required"),
});

export const updateTicketStatusSchema = z.object({
    status: z.enum([
        TicketStatus.OPEN,
        TicketStatus.WORKING,
        TicketStatus.WAITING_ON_USER,
        TicketStatus.RESOLVED,
        TicketStatus.CLOSED,
    ]),
    resolutionSummary: z.string().trim().max(2000).optional(),
    reason: z.string().trim().max(500).optional(),
});

export const updateTicketPrioritySchema = z.object({
    priority: z.enum([
        TicketPriority.LOW,
        TicketPriority.MEDIUM,
        TicketPriority.HIGH,
        TicketPriority.URGENT,
    ]),
});

export const internalNoteSchema = z.object({
    content: z.string().trim().min(1, "Note content is required").max(2000),
});

export const toggleMediationSchema = z.object({
    includeCounterpartyInChat: z.boolean(),
});

export const requestCallbackSchema = z.object({
    phoneNumber: z
        .string()
        .trim()
        .min(6, "Valid phone number is required")
        .max(30),
    preferredTime: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(500).optional(),
});

export const logPhoneCallSchema = z.object({
    targetRole: z.enum(["CUSTOMER", "PROVIDER"]),
    phoneNumber: z
        .string()
        .trim()
        .min(6, "Valid phone number is required")
        .max(30),
    callType: z.enum([
        TicketCallType.OUTBOUND_PHONE,
        TicketCallType.INBOUND_PHONE,
        TicketCallType.CALLBACK_REQUEST,
    ]),
    outcome: z.enum([
        TicketCallOutcome.REQUESTED,
        TicketCallOutcome.CONNECTED,
        TicketCallOutcome.NO_ANSWER,
        TicketCallOutcome.COMPLETED,
    ]),
    durationSeconds: z.number().int().min(0).max(86400).optional(),
    notes: z.string().trim().max(1000).optional(),
});

export const ticketUploadUrlSchema = z.object({
    fileName: z.string().trim().min(1).max(255),
    fileType: z.string().trim().min(1).max(100),
});
