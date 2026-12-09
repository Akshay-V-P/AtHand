import mongoose, { Document, Schema } from "mongoose";
import { TicketCallOutcome } from "../../../domain/enums/TicketCallOutcome";
import { TicketCallType } from "../../../domain/enums/TicketCallType";

export interface ITicketCallLogDocument extends Document {
    ticketId: mongoose.Types.ObjectId;
    actorId: mongoose.Types.ObjectId;
    actorRole: string;
    targetUserId?: mongoose.Types.ObjectId;
    targetRole?: string;
    phoneNumber: string;
    callType: TicketCallType;
    outcome: TicketCallOutcome;
    preferredTime?: string;
    durationSeconds?: number;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

const ticketCallLogSchema = new Schema<ITicketCallLogDocument>(
    {
        ticketId: {
            type: Schema.Types.ObjectId,
            ref: "Ticket",
            required: true,
        },
        actorId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        actorRole: {
            type: String,
            required: true,
            trim: true,
        },
        targetUserId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            default: undefined,
        },
        targetRole: {
            type: String,
            trim: true,
            default: undefined,
        },
        phoneNumber: {
            type: String,
            required: true,
            trim: true,
        },
        callType: {
            type: String,
            enum: Object.values(TicketCallType),
            required: true,
        },
        outcome: {
            type: String,
            enum: Object.values(TicketCallOutcome),
            required: true,
        },
        preferredTime: {
            type: String,
            trim: true,
            default: undefined,
        },
        durationSeconds: {
            type: Number,
            min: 0,
            default: undefined,
        },
        notes: {
            type: String,
            trim: true,
            default: undefined,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

ticketCallLogSchema.index({ ticketId: 1, createdAt: -1 });

export const TicketCallLogModel = mongoose.model<ITicketCallLogDocument>(
    "TicketCallLog",
    ticketCallLogSchema
);
