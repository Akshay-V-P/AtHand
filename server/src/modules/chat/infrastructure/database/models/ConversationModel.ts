import mongoose, { Document, Schema } from "mongoose";
import { ChatContextType } from "../../../domain/enums/ChatContextType";
import { ChatMessageType } from "../../../domain/enums/ChatMessageType";
import { ChatParticipantRole } from "../../../domain/enums/ChatParticipantRole";
import { ConversationStatus } from "../../../domain/enums/ConversationStatus";

export interface IConversationDocument extends Document {
    contextType: ChatContextType;
    contextId: mongoose.Types.ObjectId;
    participants: Array<{
        userId: mongoose.Types.ObjectId;
        role: ChatParticipantRole;
        joinedAt: Date;
        lastReadAt?: Date;
    }>;
    lastMessage?: {
        content: string;
        senderId: mongoose.Types.ObjectId;
        senderRole: ChatParticipantRole;
        messageType: ChatMessageType;
        createdAt: Date;
    };
    status: ConversationStatus;
    metadata?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
}

const participantSchema = new Schema(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        role: {
            type: String,
            enum: Object.values(ChatParticipantRole),
            required: true,
        },
        joinedAt: {
            type: Date,
            default: Date.now,
            required: true,
        },
        lastReadAt: {
            type: Date,
            default: null,
        },
    },
    { _id: false }
);

const lastMessageSchema = new Schema(
    {
        content: { type: String, required: true, trim: true },
        senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        senderRole: {
            type: String,
            enum: Object.values(ChatParticipantRole),
            required: true,
        },
        messageType: {
            type: String,
            enum: Object.values(ChatMessageType),
            required: true,
        },
        createdAt: { type: Date, required: true },
    },
    { _id: false }
);

const conversationSchema = new Schema<IConversationDocument>(
    {
        contextType: {
            type: String,
            enum: Object.values(ChatContextType),
            required: true,
        },
        contextId: {
            type: Schema.Types.ObjectId,
            required: true,
        },
        participants: {
            type: [participantSchema],
            required: true,
            default: [],
        },
        lastMessage: {
            type: lastMessageSchema,
            default: undefined,
        },
        status: {
            type: String,
            enum: Object.values(ConversationStatus),
            default: ConversationStatus.ACTIVE,
            required: true,
        },
        metadata: {
            type: Schema.Types.Mixed,
            default: {},
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

conversationSchema.index({ contextType: 1, contextId: 1 }, { unique: true });
conversationSchema.index({ "participants.userId": 1, updatedAt: -1 });

export const ConversationModel = mongoose.model<IConversationDocument>(
    "Conversation",
    conversationSchema
);
