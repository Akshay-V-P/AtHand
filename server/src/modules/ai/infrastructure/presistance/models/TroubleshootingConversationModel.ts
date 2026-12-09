import mongoose, { InferSchemaType, Schema } from "mongoose";

const PersistedMessageSchema = new Schema(
    {
        role: {
            type: String,
            enum: ["customer", "assistant"],
            required: true,
        },
        content: {
            type: String,
            required: true,
            trim: true,
        },
        nextAction: {
            type: String,
            enum: ["ASK_QUESTION", "SUGGEST_CHECK", "RESOLVED", "ESCALATE"],
            default: undefined,
        },
        isResolved: {
            type: Boolean,
            default: undefined,
        },
        timestamp: {
            type: Date,
            required: true,
            default: Date.now,
        },
    },
    { _id: false }
);

const ServiceRequestDraftSchema = new Schema(
    {
        title: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        categoryId: { type: String, default: null },
        categoryName: { type: String, default: null },
        productBrand: { type: String, default: "" },
        productModel: { type: String, default: "" },
    },
    { _id: false }
);

const DraftAddressSchema = new Schema(
    {
        houseName: { type: String, default: "" },
        area: { type: String, default: "" },
        city: { type: String, default: "" },
        state: { type: String, default: "" },
        pincode: { type: String, default: "" },
        coordinates: {
            type: {
                type: String,
                enum: ["Point"],
                default: "Point",
            },
            coordinates: {
                type: [Number],
                default: [76.2673, 9.9312],
            },
        },
    },
    { _id: false }
);

const DraftFormStateSchema = new Schema(
    {
        selectedAddressId: { type: String, default: undefined },
        address: { type: DraftAddressSchema, default: undefined },
        urgency: {
            type: String,
            enum: ["LOW", "NORMAL", "HIGH", "EMERGENCY"],
            default: undefined,
        },
        serviceMode: {
            type: String,
            enum: ["ONSITE", "WORKSHOP", "COLLECTION_AND_RETURN"],
            default: undefined,
        },
        preferredDate: { type: String, default: undefined },
        preferredTimeSlot: { type: String, default: undefined },
        media: [{ type: String }],
    },
    { _id: false }
);

const TroubleshootingConversationSchema = new Schema(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "Users",
            required: true,
            index: true,
        },
        sessionId: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
            default: "New Troubleshooting",
        },
        messages: {
            type: [PersistedMessageSchema],
            default: [],
        },
        lastAction: {
            type: String,
            enum: ["ASK_QUESTION", "SUGGEST_CHECK", "RESOLVED", "ESCALATE"],
            default: null,
        },
        isResolved: {
            type: Boolean,
            default: false,
        },
        isEscalated: {
            type: Boolean,
            default: false,
        },
        serviceRequestDraft: {
            type: ServiceRequestDraftSchema,
            default: null,
        },
        draftFormState: {
            type: DraftFormStateSchema,
            default: null,
        },
        submissionStatus: {
            type: String,
            enum: ["NONE", "DRAFT", "SUBMITTING", "SUBMITTED"],
            default: "NONE",
        },
        serviceRequestId: {
            type: Schema.Types.ObjectId,
            ref: "ServiceRequests",
            default: null,
        },
        submittedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        collection: "troubleshootingconversations",
    }
);

TroubleshootingConversationSchema.index({ userId: 1, updatedAt: -1 });
TroubleshootingConversationSchema.index(
    { userId: 1, sessionId: 1 },
    { unique: true }
);

export type TroubleshootingConversationSchemaType = InferSchemaType<
    typeof TroubleshootingConversationSchema
>;

export default mongoose.model(
    "TroubleshootingConversations",
    TroubleshootingConversationSchema
);
