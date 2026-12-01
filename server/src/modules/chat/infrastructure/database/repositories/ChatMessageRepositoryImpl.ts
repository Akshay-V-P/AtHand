import { isValidObjectId, Types } from "mongoose";
import { ChatMessage } from "../../../domain/entities/ChatMessage";
import { ChatMessageType } from "../../../domain/enums/ChatMessageType";
import {
    CreateChatMessageInput,
    GetMessagesOptions,
    IChatMessageRepository,
    PaginatedChatMessages,
} from "../../../domain/repositories/IChatMessageRepository";
import { ChatMessageDbMapper } from "../mappers/ChatMessageDbMapper";
import { ChatMessageModel } from "../models/ChatMessageModel";

export class ChatMessageRepositoryImpl implements IChatMessageRepository {
    async create(input: CreateChatMessageInput): Promise<ChatMessage> {
        const doc = await ChatMessageModel.create({
            conversationId: new Types.ObjectId(input.conversationId),
            senderId: new Types.ObjectId(input.senderId),
            senderRole: input.senderRole,
            messageType: input.messageType,
            content: input.content,
            attachments: input.attachments,
            clientMessageId: input.clientMessageId,
        });
        return ChatMessageDbMapper.toDomain(doc);
    }

    async findByClientMessageId(
        conversationId: string,
        clientMessageId: string
    ): Promise<ChatMessage | null> {
        if (!isValidObjectId(conversationId) || !clientMessageId) return null;
        const doc = await ChatMessageModel.findOne({
            conversationId: new Types.ObjectId(conversationId),
            clientMessageId,
        }).lean();
        return doc ? ChatMessageDbMapper.toDomain(doc) : null;
    }

    async findPaginatedByConversationId(
        conversationId: string,
        options: GetMessagesOptions = {}
    ): Promise<PaginatedChatMessages> {
        const limit = Math.max(1, Math.min(100, Number(options.limit) || 30));

        if (!isValidObjectId(conversationId)) {
            return { items: [], hasMore: false };
        }

        const filter: Record<string, unknown> = {
            conversationId: new Types.ObjectId(conversationId),
        };

        if (options.before && isValidObjectId(options.before)) {
            filter._id = { $lt: new Types.ObjectId(options.before) };
        }

        const docs = await ChatMessageModel.find(filter)
            .sort({ _id: -1 })
            .limit(limit + 1)
            .lean();

        const hasMore = docs.length > limit;
        const sliced = hasMore ? docs.slice(0, limit) : docs;
        const items = sliced.reverse().map((doc) => ChatMessageDbMapper.toDomain(doc));
        const nextCursor = hasMore && items.length > 0 ? items[0].id : undefined;

        return {
            items,
            hasMore,
            nextCursor,
        };
    }

    async countUnreadMessages(
        conversationId: string,
        recipientUserId: string,
        afterDate?: Date
    ): Promise<number> {
        if (!isValidObjectId(conversationId) || !isValidObjectId(recipientUserId)) {
            return 0;
        }

        const filter: Record<string, unknown> = {
            conversationId: new Types.ObjectId(conversationId),
            senderId: { $ne: new Types.ObjectId(recipientUserId) },
            messageType: { $ne: ChatMessageType.SYSTEM },
        };

        if (afterDate) {
            filter.createdAt = { $gt: afterDate };
        }

        return ChatMessageModel.countDocuments(filter);
    }
}
