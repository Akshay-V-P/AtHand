import mongoose, { Document, Schema } from "mongoose";
import { TicketCategory } from "../../../domain/enums/TicketCategory";
import { TicketPriority } from "../../../domain/enums/TicketPriority";
import { TicketReporterRole } from "../../../domain/enums/TicketReporterRole";
import { TicketStatus } from "../../../domain/enums/TicketStatus";

export interface ITicketDocument extends Document {
    ticketNumber: string;
    reporterId: mongoose.Types.ObjectId;
    reporterRole: TicketReporterRole;
    category: TicketCategory;
    referenceId?: string;
    referenceLabel?: string;
    referenceSnapshot?: Record<string, unknown>;
    counterpartyUserId?: mongoose.Types.ObjectId;
    includeCounterpartyInChat: boolean;
    subject: string;
    description: string;
    attachments: string[];
    priority: TicketPriority;
    status: TicketStatus;
    assignedAdminId?: mongoose.Types.ObjectId;
    assignedByAdminId?: mongoose.Types.ObjectId;
    assignedAt?: Date;
    resolutionSummary?: string;
    resolvedAt?: Date;
    closedAt?: Date;
    activities: Array<{
        _id?: mongoose.Types.ObjectId;
        type: string;
        actorId: string;
        actorRole: string;
        actorName?: string;
        message: string;
        metadata?: Record<string, unknown>;
        createdAt: Date;
    }>;
    internalNotes: Array<{
        _id?: mongoose.Types.ObjectId;
        authorId: string;
        authorName?: string;
        content: string;
        createdAt: Date;
    }>;
    createdAt: Date;
    updatedAt: Date;
}

const ticketActivitySchema = new Schema(
    {
        type: { type: String, required: true, trim: true },
        actorId: { type: String, required: true },
        actorRole: { type: String, required: true },
        actorName: { type: String, trim: true },
        message: { type: String, required: true, trim: true },
        metadata: { type: Schema.Types.Mixed, default: {} },
        createdAt: { type: Date, default: Date.now, required: true },
    },
    { _id: true }
);

const ticketInternalNoteSchema = new Schema(
    {
        authorId: { type: String, required: true },
        authorName: { type: String, trim: true },
        content: { type: String, required: true, trim: true },
        createdAt: { type: Date, default: Date.now, required: true },
    },
    { _id: true }
);

const ticketSchema = new Schema<ITicketDocument>(
    {
        ticketNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        reporterId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        reporterRole: {
            type: String,
            enum: Object.values(TicketReporterRole),
            required: true,
        },
        category: {
            type: String,
            enum: Object.values(TicketCategory),
            required: true,
        },
        referenceId: {
            type: String,
            trim: true,
            default: undefined,
        },
        referenceLabel: {
            type: String,
            trim: true,
            default: undefined,
        },
        referenceSnapshot: {
            type: Schema.Types.Mixed,
            default: {},
        },
        counterpartyUserId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            default: undefined,
        },
        includeCounterpartyInChat: {
            type: Boolean,
            default: false,
            required: true,
        },
        subject: {
            type: String,
            required: true,
            trim: true,
        },
        description: {
            type: String,
            required: true,
            trim: true,
        },
        attachments: {
            type: [String],
            default: [],
        },
        priority: {
            type: String,
            enum: Object.values(TicketPriority),
            default: TicketPriority.MEDIUM,
            required: true,
        },
        status: {
            type: String,
            enum: Object.values(TicketStatus),
            default: TicketStatus.OPEN,
            required: true,
        },
        assignedAdminId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            default: undefined,
        },
        assignedByAdminId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            default: undefined,
        },
        assignedAt: {
            type: Date,
            default: undefined,
        },
        resolutionSummary: {
            type: String,
            trim: true,
            default: undefined,
        },
        resolvedAt: {
            type: Date,
            default: undefined,
        },
        closedAt: {
            type: Date,
            default: undefined,
        },
        activities: {
            type: [ticketActivitySchema],
            default: [],
        },
        internalNotes: {
            type: [ticketInternalNoteSchema],
            default: [],
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

ticketSchema.index({ reporterId: 1, createdAt: -1 });
ticketSchema.index({ status: 1, priority: 1, createdAt: -1 });
ticketSchema.index({ assignedAdminId: 1, status: 1, createdAt: -1 });
ticketSchema.index({ category: 1, referenceId: 1 });

export const TicketModel = mongoose.model<ITicketDocument>("Ticket", ticketSchema);
