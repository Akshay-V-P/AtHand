import { isValidObjectId, Types } from "mongoose";
import { PaginatedResult } from "../../../../../shared/application/dtos/PaginatedResultDTO";
import { Conversation, ILastMessagePreview } from "../../../domain/entities/Conversation";
import { ChatContextType } from "../../../domain/enums/ChatContextType";
import { ConversationStatus } from "../../../domain/enums/ConversationStatus";
import {
    CreateConversationInput,
    CreateConversationParticipantInput,
    GetConversationsByUserOptions,
    IConversationRepository,
} from "../../../domain/repositories/IConversationRepository";
import { ConversationDbMapper } from "../mappers/ConversationDbMapper";
import { ConversationModel } from "../models/ConversationModel";

export class ConversationRepositoryImpl implements IConversationRepository {
    async findById(id: string): Promise<Conversation | null> {
        if (!isValidObjectId(id)) return null;
        const doc = await ConversationModel.findById(id).lean();
        return doc ? ConversationDbMapper.toDomain(doc) : null;
    }

    async findByContext(
        contextType: ChatContextType,
        contextId: string
    ): Promise<Conversation | null> {
        if (!isValidObjectId(contextId)) return null;
        const doc = await ConversationModel.findOne({
            contextType,
            contextId: new Types.ObjectId(contextId),
        }).lean();
        return doc ? ConversationDbMapper.toDomain(doc) : null;
    }

    async createOrGetByContext(
        input: CreateConversationInput
    ): Promise<{ conversation: Conversation; created: boolean }> {
        const existing = await this.findByContext(input.contextType, input.contextId);
        if (existing) {
            return { conversation: existing, created: false };
        }

        try {
            const now = new Date();
            const doc = await ConversationModel.create({
                contextType: input.contextType,
                contextId: new Types.ObjectId(input.contextId),
                participants: input.participants.map((p) => ({
                    userId: new Types.ObjectId(p.userId),
                    role: p.role,
                    joinedAt: p.joinedAt ?? now,
                    lastReadAt: p.lastReadAt ?? undefined,
                })),
                status: input.status ?? ConversationStatus.ACTIVE,
                metadata: input.metadata ?? {},
            });
            return { conversation: ConversationDbMapper.toDomain(doc), created: true };
        } catch (error: any) {
            if (error?.code === 11000) {
                const concurrent = await this.findByContext(input.contextType, input.contextId);
                if (concurrent) {
                    return { conversation: concurrent, created: false };
                }
            }
            throw error;
        }
    }

    async findByParticipantUserId(
        userId: string,
        options: GetConversationsByUserOptions = {}
    ): Promise<PaginatedResult<Conversation>> {
        const page = Math.max(1, Number(options.page) || 1);
        const limit = Math.max(1, Math.min(50, Number(options.limit) || 20));
        const skip = (page - 1) * limit;

        if (!isValidObjectId(userId)) {
            return { items: [], totalItems: 0, page, limit, totalPages: 1 };
        }

        const filter: Record<string, unknown> = {
            "participants.userId": new Types.ObjectId(userId),
        };
        if (options.contextType) {
            filter.contextType = options.contextType;
        }

        const [docs, totalItems] = await Promise.all([
            ConversationModel.find(filter)
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            ConversationModel.countDocuments(filter),
        ]);

        return {
            items: docs.map((doc) => ConversationDbMapper.toDomain(doc)),
            totalItems,
            page,
            limit,
            totalPages: Math.ceil(totalItems / limit) || 1,
        };
    }

    async syncParticipants(
        conversationId: string,
        participants: CreateConversationParticipantInput[],
        status?: ConversationStatus,
        metadata?: Record<string, unknown>
    ): Promise<Conversation | null> {
        if (!isValidObjectId(conversationId)) return null;
        const current = await ConversationModel.findById(conversationId);
        if (!current) return null;

        const now = new Date();
        const existingMap = new Map(
            current.participants.map((p) => [`${p.userId.toString()}:${p.role}`, p])
        );

        let changed = false;
        const merged = [...current.participants];

        for (const incoming of participants) {
            const key = `${incoming.userId}:${incoming.role}`;
            if (!existingMap.has(key)) {
                merged.push({
                    userId: new Types.ObjectId(incoming.userId),
                    role: incoming.role,
                    joinedAt: incoming.joinedAt ?? now,
                    lastReadAt: incoming.lastReadAt,
                });
                changed = true;
            }
        }

        if (status && current.status !== status) {
            current.status = status;
            changed = true;
        }

        if (metadata) {
            const nextMeta = { ...(current.metadata || {}), ...metadata };
            if (JSON.stringify(nextMeta) !== JSON.stringify(current.metadata || {})) {
                current.metadata = nextMeta;
                changed = true;
            }
        }

        if (!changed) {
            return ConversationDbMapper.toDomain(current);
        }

        current.participants = merged;
        const saved = await current.save();
        return ConversationDbMapper.toDomain(saved);
    }

    async updateLastMessage(
        conversationId: string,
        lastMessage: ILastMessagePreview,
        senderId: string,
        readAt: Date
    ): Promise<Conversation | null> {
        if (!isValidObjectId(conversationId)) return null;

        const updatePayload: Record<string, unknown> = {
            $set: {
                lastMessage: {
                    content: lastMessage.content,
                    senderId: new Types.ObjectId(lastMessage.senderId),
                    senderRole: lastMessage.senderRole,
                    messageType: lastMessage.messageType,
                    createdAt: lastMessage.createdAt,
                },
            },
        };

        const options: Record<string, unknown> = { new: true };

        if (isValidObjectId(senderId)) {
            (updatePayload.$set as Record<string, unknown>)["participants.$[sender].lastReadAt"] =
                readAt;
            options.arrayFilters = [{ "sender.userId": new Types.ObjectId(senderId) }];
        }

        const updated = await ConversationModel.findByIdAndUpdate(
            conversationId,
            updatePayload,
            options
        ).lean();

        return updated ? ConversationDbMapper.toDomain(updated) : null;
    }

    async updateParticipantLastRead(
        conversationId: string,
        userId: string,
        readAt: Date
    ): Promise<Conversation | null> {
        if (!isValidObjectId(conversationId) || !isValidObjectId(userId)) return null;

        const updated = await ConversationModel.findOneAndUpdate(
            {
                _id: new Types.ObjectId(conversationId),
                "participants.userId": new Types.ObjectId(userId),
            },
            {
                $set: {
                    "participants.$[member].lastReadAt": readAt,
                },
            },
            {
                new: true,
                arrayFilters: [{ "member.userId": new Types.ObjectId(userId) }],
            }
        ).lean();

        return updated ? ConversationDbMapper.toDomain(updated) : null;
    }
}
