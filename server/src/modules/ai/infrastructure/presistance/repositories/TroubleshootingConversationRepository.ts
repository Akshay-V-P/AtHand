import mongoose from "mongoose";
import type {
    TroubleshootingConversation,
    TroubleshootingConversationSummary,
} from "../../../domain/entities/TroubleshootingConversation";
import type {
    AppendTurnInput,
    ITroubleshootingConversationRepository,
    UpdateDraftInput,
} from "../../../domain/repositories/ITroubleshootingConversationRepository";
import TroubleshootingConversationModel from "../models/TroubleshootingConversationModel";
import type { Decision } from "../../graph/nodes/decideNextAction";

function buildConversationTitle(rawText: string): string {
    const cleaned = rawText.trim().replace(/\s+/g, " ");
    if (!cleaned) return "New Troubleshooting";
    return cleaned.length > 72 ? `${cleaned.slice(0, 69)}...` : cleaned;
}

function mapToDomain(raw: any): TroubleshootingConversation {
    return {
        id: raw._id?.toString(),
        userId: raw.userId?.toString() ?? "",
        sessionId: raw.sessionId,
        title: raw.title || "New Troubleshooting",
        messages: Array.isArray(raw.messages)
            ? raw.messages.map((m: any) => ({
                  role: m.role,
                  content: m.content,
                  nextAction: m.nextAction ?? undefined,
                  isResolved: m.isResolved ?? undefined,
                  timestamp: m.timestamp ? new Date(m.timestamp) : new Date(),
              }))
            : [],
        lastAction: (raw.lastAction as Decision | null) ?? null,
        isResolved: Boolean(raw.isResolved),
        isEscalated: Boolean(raw.isEscalated),
        serviceRequestDraft: raw.serviceRequestDraft
            ? {
                  title: raw.serviceRequestDraft.title,
                  description: raw.serviceRequestDraft.description,
                  categoryId: raw.serviceRequestDraft.categoryId ?? null,
                  categoryName: raw.serviceRequestDraft.categoryName ?? null,
                  productBrand: raw.serviceRequestDraft.productBrand ?? "",
                  productModel: raw.serviceRequestDraft.productModel ?? "",
              }
            : null,
        draftFormState: raw.draftFormState
            ? {
                  selectedAddressId:
                      raw.draftFormState.selectedAddressId ?? undefined,
                  address: raw.draftFormState.address ?? undefined,
                  urgency: raw.draftFormState.urgency ?? undefined,
                  serviceMode: raw.draftFormState.serviceMode ?? undefined,
                  preferredDate: raw.draftFormState.preferredDate ?? undefined,
                  preferredTimeSlot:
                      raw.draftFormState.preferredTimeSlot ?? undefined,
                  media: Array.isArray(raw.draftFormState.media)
                      ? raw.draftFormState.media
                      : undefined,
              }
            : null,
        submissionStatus: raw.submissionStatus || "NONE",
        serviceRequestId: raw.serviceRequestId
            ? raw.serviceRequestId.toString()
            : null,
        submittedAt: raw.submittedAt ? new Date(raw.submittedAt) : null,
        createdAt: raw.createdAt ? new Date(raw.createdAt) : undefined,
        updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : undefined,
    };
}

export class TroubleshootingConversationRepository
    implements ITroubleshootingConversationRepository
{
    async findBySessionId(
        sessionId: string
    ): Promise<TroubleshootingConversation | null> {
        const doc = await TroubleshootingConversationModel.findOne({
            sessionId,
        }).lean();
        return doc ? mapToDomain(doc) : null;
    }

    async findSummariesByUserId(
        userId: string
    ): Promise<TroubleshootingConversationSummary[]> {
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return [];
        }
        const docs = await TroubleshootingConversationModel.find({
            userId: new mongoose.Types.ObjectId(userId),
        })
            .select(
                "sessionId title lastAction isResolved isEscalated submissionStatus serviceRequestId messages createdAt updatedAt"
            )
            .sort({ updatedAt: -1 })
            .limit(50)
            .lean();

        return docs.map((doc: any) => {
            const msgs = Array.isArray(doc.messages) ? doc.messages : [];
            const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
            return {
                sessionId: doc.sessionId,
                title: doc.title || "New Troubleshooting",
                lastAction: (doc.lastAction as Decision | null) ?? null,
                isResolved: Boolean(doc.isResolved),
                isEscalated: Boolean(doc.isEscalated),
                submissionStatus: doc.submissionStatus || "NONE",
                serviceRequestId: doc.serviceRequestId
                    ? doc.serviceRequestId.toString()
                    : null,
                messageCount: msgs.length,
                lastMessagePreview: lastMsg?.content
                    ? String(lastMsg.content).slice(0, 120)
                    : "",
                createdAt: doc.createdAt ? new Date(doc.createdAt) : new Date(),
                updatedAt: doc.updatedAt ? new Date(doc.updatedAt) : new Date(),
            };
        });
    }

    async appendTurn(
        input: AppendTurnInput
    ): Promise<TroubleshootingConversation> {
        const userObjectId = new mongoose.Types.ObjectId(input.userId);
        const existing = await TroubleshootingConversationModel.findOne({
            sessionId: input.sessionId,
        }).lean();

        if (!existing) {
            const created = await TroubleshootingConversationModel.create({
                userId: userObjectId,
                sessionId: input.sessionId,
                title: input.serviceRequestDraft?.title
                    ? buildConversationTitle(input.serviceRequestDraft.title)
                    : buildConversationTitle(input.customerMessage.content),
                messages: [input.customerMessage, input.assistantMessage],
                lastAction: input.lastAction,
                isResolved: input.isResolved,
                isEscalated: input.isEscalated,
                serviceRequestDraft: input.serviceRequestDraft ?? null,
                draftFormState: null,
                submissionStatus: input.serviceRequestDraft ? "DRAFT" : "NONE",
                serviceRequestId: null,
                submittedAt: null,
            });
            return mapToDomain(created.toObject());
        }

        const updateFields: Record<string, unknown> = {
            lastAction: input.lastAction,
            isResolved: input.isResolved,
            isEscalated: Boolean(existing.isEscalated) || input.isEscalated,
        };

        // Only populate draft if none exists yet and the conversation hasn't been submitted
        if (
            input.serviceRequestDraft &&
            !existing.serviceRequestDraft &&
            existing.submissionStatus !== "SUBMITTED" &&
            existing.submissionStatus !== "SUBMITTING"
        ) {
            updateFields.serviceRequestDraft = input.serviceRequestDraft;
            updateFields.submissionStatus = "DRAFT";
            if (!existing.title || existing.title === "New Troubleshooting") {
                updateFields.title = buildConversationTitle(
                    input.serviceRequestDraft.title
                );
            }
        }

        const updated = await TroubleshootingConversationModel.findOneAndUpdate(
            {
                sessionId: input.sessionId,
                userId: userObjectId,
            },
            {
                $push: {
                    messages: {
                        $each: [input.customerMessage, input.assistantMessage],
                    },
                },
                $set: updateFields,
            },
            { new: true }
        ).lean();

        if (!updated) {
            throw new Error(
                "Failed to persist troubleshooting conversation turn"
            );
        }

        return mapToDomain(updated);
    }

    async updateDraft(
        input: UpdateDraftInput
    ): Promise<TroubleshootingConversation | null> {
        const userObjectId = new mongoose.Types.ObjectId(input.userId);
        const setPayload: Record<string, unknown> = {
            serviceRequestDraft: input.serviceRequestDraft,
        };
        if (input.draftFormState !== undefined) {
            setPayload.draftFormState = input.draftFormState;
        }

        const updated = await TroubleshootingConversationModel.findOneAndUpdate(
            {
                sessionId: input.sessionId,
                userId: userObjectId,
                submissionStatus: { $in: ["DRAFT", "NONE"] },
            },
            { $set: setPayload },
            { new: true }
        ).lean();

        return updated ? mapToDomain(updated) : null;
    }

    async acquireSubmissionLock(
        sessionId: string,
        userId: string
    ): Promise<TroubleshootingConversation | null> {
        const userObjectId = new mongoose.Types.ObjectId(userId);
        const locked = await TroubleshootingConversationModel.findOneAndUpdate(
            {
                sessionId,
                userId: userObjectId,
                isEscalated: true,
                submissionStatus: "DRAFT",
                serviceRequestId: null,
            },
            {
                $set: {
                    submissionStatus: "SUBMITTING",
                },
            },
            { new: true }
        ).lean();

        return locked ? mapToDomain(locked) : null;
    }

    async markSubmitted(input: {
        sessionId: string;
        userId: string;
        serviceRequestId: string;
        serviceRequestDraft: UpdateDraftInput["serviceRequestDraft"];
        draftFormState: UpdateDraftInput["draftFormState"];
    }): Promise<TroubleshootingConversation | null> {
        const userObjectId = new mongoose.Types.ObjectId(input.userId);
        const requestObjectId = new mongoose.Types.ObjectId(
            input.serviceRequestId
        );

        const updated = await TroubleshootingConversationModel.findOneAndUpdate(
            {
                sessionId: input.sessionId,
                userId: userObjectId,
                submissionStatus: "SUBMITTING",
            },
            {
                $set: {
                    submissionStatus: "SUBMITTED",
                    serviceRequestId: requestObjectId,
                    serviceRequestDraft: input.serviceRequestDraft,
                    draftFormState: input.draftFormState ?? null,
                    submittedAt: new Date(),
                },
            },
            { new: true }
        ).lean();

        return updated ? mapToDomain(updated) : null;
    }

    async releaseSubmissionLock(
        sessionId: string,
        userId: string
    ): Promise<void> {
        const userObjectId = new mongoose.Types.ObjectId(userId);
        await TroubleshootingConversationModel.findOneAndUpdate(
            {
                sessionId,
                userId: userObjectId,
                submissionStatus: "SUBMITTING",
                serviceRequestId: null,
            },
            {
                $set: {
                    submissionStatus: "DRAFT",
                },
            }
        );
    }
}
