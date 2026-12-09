import mongoose, { Document, Schema } from "mongoose";
import { ChatMessageType } from "../../../domain/enums/ChatMessageType";
import { ChatParticipantRole } from "../../../domain/enums/ChatParticipantRole";

export interface IChatMessageDocument extends Document {
    conversationId: mongoose.Types.ObjectId;
    senderId: mongoose.Types.ObjectId;
    senderRole: ChatParticipantRole;
    messageType: ChatMessageType;
    content: string;
    attachments?: Array<{
        key: string;
        fileName?: string;
        mimeType?: string;
    }>;
    clientMessageId?: string;
    createdAt: Date;
    updatedAt: Date;
}

const attachmentSchema = new Schema(
    {
        key: { type: String, required: true, trim: true },
        fileName: { type: String, trim: true },
        mimeType: { type: String, trim: true },
    },
    { _id: false }
);

const chatMessageSchema = new Schema<IChatMessageDocument>(
    {
        conversationId: {
            type: Schema.Types.ObjectId,
            ref: "Conversation",
            required: true,
        },
        senderId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        senderRole: {
            type: String,
            enum: Object.values(ChatParticipantRole),
            required: true,
        },
        messageType: {
            type: String,
            enum: Object.values(ChatMessageType),
            default: ChatMessageType.TEXT,
            required: true,
        },
        content: {
            type: String,
            default: "",
            trim: true,
        },
        attachments: {
            type: [attachmentSchema],
            default: undefined,
        },
        clientMessageId: {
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

chatMessageSchema.index({ conversationId: 1, createdAt: -1 });
chatMessageSchema.index(
    { conversationId: 1, clientMessageId: 1 },
    {
        unique: true,
        partialFilterExpression: { clientMessageId: { $type: "string" } },
    }
);

export const ChatMessageModel = mongoose.model<IChatMessageDocument>(
    "ChatMessage",
    chatMessageSchema
);
