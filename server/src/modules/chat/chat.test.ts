import { describe, test } from "node:test";
import assert from "node:assert";
import mongoose from "mongoose";
import { EventBus } from "../../shared/events/EventBus";
import { EVENT_TYPES } from "../../shared/events/EventTypes";
import {
    ChatConversationReadEvent,
    ChatMessageSentEvent,
} from "../../shared/events/EventPayloads";
import { UserRole } from "../auth/domain/enum/UserRole";
import { OrderStatus } from "../order/domain/enums/OrderStatus";
import { OrderRepository } from "../order/infrastructure/database/repositories/OrderRepository";
import { MarkConversationReadUseCase } from "./application/usecases/MarkConversationReadUseCase";
import { SendMessageUseCase } from "./application/usecases/SendMessageUseCase";
import { GetOrCreateConversationUseCase } from "./application/usecases/GetOrCreateConversationUseCase";
import { IParticipantProfileLoader } from "./application/ports/IParticipantProfileLoader";
import { ChatMessage } from "./domain/entities/ChatMessage";
import { Conversation } from "./domain/entities/Conversation";
import { ChatContextType } from "./domain/enums/ChatContextType";
import { ChatMessageType } from "./domain/enums/ChatMessageType";
import { ChatParticipantRole } from "./domain/enums/ChatParticipantRole";
import { ConversationStatus } from "./domain/enums/ConversationStatus";
import { IChatMessageRepository } from "./domain/repositories/IChatMessageRepository";
import { IConversationRepository } from "./domain/repositories/IConversationRepository";
import { ChatContextResolverRegistry } from "./infrastructure/resolvers/ChatContextResolverRegistry";
import { OrderChatContextResolver } from "./infrastructure/resolvers/OrderChatContextResolver";

const CUSTOMER_USER_ID = new mongoose.Types.ObjectId().toString();
const PROVIDER_USER_ID = new mongoose.Types.ObjectId().toString();
const PROVIDER_ID = new mongoose.Types.ObjectId().toString();
const STRANGER_USER_ID = new mongoose.Types.ObjectId().toString();
const ORDER_ID = new mongoose.Types.ObjectId().toString();
const CONVERSATION_ID = new mongoose.Types.ObjectId().toString();

function createMockProfileLoader(): IParticipantProfileLoader {
    return {
        loadProfiles: async (participants) =>
            participants.map((p) => ({
                userId: p.userId,
                role: p.role,
                name:
                    p.role === ChatParticipantRole.PROVIDER
                        ? "FixIt Pro"
                        : "Alex Customer",
                avatarUrl: null,
                joinedAt: p.joinedAt.toISOString(),
                lastReadAt: p.lastReadAt?.toISOString(),
            })),
    };
}

describe("Reusable Chat Module Test Suite", () => {
    test("1. OrderChatContextResolver authorizes customer and provider user, rejects unrelated users, and locks cancelled orders", async () => {
        let currentOrderStatus = OrderStatus.ACCEPTED;

        const mockOrderRepo = {
            findById: async (id: string) =>
                id === ORDER_ID
                    ? {
                          id: ORDER_ID,
                          orderNumber: "REP-4042",
                          requestId: { title: "Screen Replacement" },
                          providerId: {
                              _id: PROVIDER_ID,
                              userId: PROVIDER_USER_ID,
                              businessName: "FixIt Pro",
                          },
                          customerId: CUSTOMER_USER_ID,
                          status: currentOrderStatus,
                      }
                    : null,
        } as unknown as OrderRepository;

        const resolver = new OrderChatContextResolver(mockOrderRepo);

        const customerContext = await resolver.resolve(ORDER_ID, {
            userId: CUSTOMER_USER_ID,
            roles: [UserRole.USER],
        });
        assert.strictEqual(customerContext.requesterRole, ChatParticipantRole.CUSTOMER);
        assert.strictEqual(customerContext.isWritable, true);
        assert.strictEqual(customerContext.status, ConversationStatus.ACTIVE);
        assert.strictEqual(customerContext.participants.length, 2);

        const providerContext = await resolver.resolve(ORDER_ID, {
            userId: PROVIDER_USER_ID,
            roles: [UserRole.USER, UserRole.PROVIDER],
        });
        assert.strictEqual(providerContext.requesterRole, ChatParticipantRole.PROVIDER);
        assert.strictEqual(providerContext.isWritable, true);

        await assert.rejects(
            () =>
                resolver.resolve(ORDER_ID, {
                    userId: STRANGER_USER_ID,
                    roles: [UserRole.USER],
                }),
            (err: any) => err?.statusCode === 403
        );

        currentOrderStatus = OrderStatus.COMPLETED;
        const completedContext = await resolver.resolve(ORDER_ID, {
            userId: CUSTOMER_USER_ID,
            roles: [UserRole.USER],
        });
        assert.strictEqual(completedContext.isWritable, false);
        assert.strictEqual(completedContext.status, ConversationStatus.LOCKED);

        currentOrderStatus = OrderStatus.CANCELLED;
        const lockedContext = await resolver.resolve(ORDER_ID, {
            userId: CUSTOMER_USER_ID,
            roles: [UserRole.USER],
        });
        assert.strictEqual(lockedContext.isWritable, false);
        assert.strictEqual(lockedContext.status, ConversationStatus.LOCKED);
    });

    test("2. GetOrCreateConversationUseCase creates conversation idempotently with unread counts", async () => {
        let storedConversation: Conversation | null = null;

        const mockOrderRepo = {
            findById: async () => ({
                id: ORDER_ID,
                orderNumber: "REP-5001",
                requestId: { title: "Battery Issue" },
                providerId: { _id: PROVIDER_ID, userId: PROVIDER_USER_ID },
                customerId: CUSTOMER_USER_ID,
                status: OrderStatus.ACCEPTED,
            }),
        } as unknown as OrderRepository;

        const mockConversationRepo = {
            createOrGetByContext: async (input: any) => {
                if (!storedConversation) {
                    storedConversation = {
                        id: CONVERSATION_ID,
                        contextType: input.contextType,
                        contextId: input.contextId,
                        participants: input.participants.map((p: any) => ({
                            userId: p.userId,
                            role: p.role,
                            joinedAt: new Date(),
                        })),
                        status: input.status,
                        metadata: input.metadata,
                    };
                    return { conversation: storedConversation, created: true };
                }
                return { conversation: storedConversation, created: false };
            },
            syncParticipants: async () => storedConversation,
        } as unknown as IConversationRepository;

        const mockMessageRepo = {
            countUnreadMessages: async () => 2,
        } as unknown as IChatMessageRepository;

        const registry = new ChatContextResolverRegistry([
            new OrderChatContextResolver(mockOrderRepo),
        ]);

        const useCase = new GetOrCreateConversationUseCase(
            mockConversationRepo,
            mockMessageRepo,
            registry,
            createMockProfileLoader()
        );

        const result = await useCase.execute({
            contextType: ChatContextType.ORDER,
            contextId: ORDER_ID,
            userId: CUSTOMER_USER_ID,
            roles: [UserRole.USER],
        });

        assert.strictEqual(result.id, CONVERSATION_ID);
        assert.strictEqual(result.viewerRole, ChatParticipantRole.CUSTOMER);
        assert.strictEqual(result.unreadCount, 2);
        assert.strictEqual(result.isWritable, true);
        assert.strictEqual(result.participants.length, 2);
    });

    test("3. SendMessageUseCase persists message, deduplicates clientMessageId, and publishes CHAT_MESSAGE_SENT", async () => {
        const eventBus = new EventBus();
        const publishedEvents: ChatMessageSentEvent[] = [];
        eventBus.subscribe<ChatMessageSentEvent>(
            EVENT_TYPES.CHAT_MESSAGE_SENT,
            (payload) => {
                publishedEvents.push(payload);
            }
        );

        const messages: ChatMessage[] = [];
        let lastUpdatedPreview: any = null;

        const mockOrderRepo = {
            findById: async () => ({
                id: ORDER_ID,
                orderNumber: "REP-7007",
                providerId: { _id: PROVIDER_ID, userId: PROVIDER_USER_ID },
                customerId: CUSTOMER_USER_ID,
                status: OrderStatus.REPAIR_IN_PROGRESS,
            }),
        } as unknown as OrderRepository;

        const conversation: Conversation = {
            id: CONVERSATION_ID,
            contextType: ChatContextType.ORDER,
            contextId: ORDER_ID,
            participants: [
                {
                    userId: CUSTOMER_USER_ID,
                    role: ChatParticipantRole.CUSTOMER,
                    joinedAt: new Date(),
                },
                {
                    userId: PROVIDER_USER_ID,
                    role: ChatParticipantRole.PROVIDER,
                    joinedAt: new Date(),
                },
            ],
            status: ConversationStatus.ACTIVE,
        };

        const mockConversationRepo = {
            findById: async () => conversation,
            syncParticipants: async () => conversation,
            updateLastMessage: async (_id: string, preview: any) => {
                lastUpdatedPreview = preview;
                return conversation;
            },
        } as unknown as IConversationRepository;

        const mockMessageRepo = {
            findByClientMessageId: async (_convId: string, clientMsgId: string) =>
                messages.find((m) => m.clientMessageId === clientMsgId) ?? null,
            create: async (input: any) => {
                const created: ChatMessage = {
                    id: `msg_${messages.length + 1}`,
                    conversationId: input.conversationId,
                    senderId: input.senderId,
                    senderRole: input.senderRole,
                    messageType: input.messageType,
                    content: input.content,
                    attachments: input.attachments,
                    clientMessageId: input.clientMessageId,
                    createdAt: new Date(),
                };
                messages.push(created);
                return created;
            },
        } as unknown as IChatMessageRepository;

        const registry = new ChatContextResolverRegistry([
            new OrderChatContextResolver(mockOrderRepo),
        ]);

        const useCase = new SendMessageUseCase(
            mockConversationRepo,
            mockMessageRepo,
            registry,
            createMockProfileLoader(),
            eventBus
        );

        await assert.rejects(
            () =>
                useCase.execute({
                    conversationId: CONVERSATION_ID,
                    senderId: CUSTOMER_USER_ID,
                    roles: [UserRole.USER],
                    content: "   ",
                }),
            (err: any) => err?.statusCode === 400
        );

        const sent = await useCase.execute({
            conversationId: CONVERSATION_ID,
            senderId: CUSTOMER_USER_ID,
            roles: [UserRole.USER],
            content: "On my way to drop off the device.",
            clientMessageId: "client-uuid-1",
        });

        assert.strictEqual(sent.senderRole, ChatParticipantRole.CUSTOMER);
        assert.strictEqual(sent.messageType, ChatMessageType.TEXT);
        assert.strictEqual(messages.length, 1);
        assert.strictEqual(lastUpdatedPreview?.content, "On my way to drop off the device.");
        assert.strictEqual(publishedEvents.length, 1);
        assert.deepStrictEqual(publishedEvents[0].participantUserIds, [
            CUSTOMER_USER_ID,
            PROVIDER_USER_ID,
        ]);

        const deduplicated = await useCase.execute({
            conversationId: CONVERSATION_ID,
            senderId: CUSTOMER_USER_ID,
            roles: [UserRole.USER],
            content: "On my way to drop off the device.",
            clientMessageId: "client-uuid-1",
        });

        assert.strictEqual(deduplicated.id, sent.id);
        assert.strictEqual(messages.length, 1);
        assert.strictEqual(publishedEvents.length, 1);
    });

    test("4. MarkConversationReadUseCase enforces participant check and publishes CHAT_CONVERSATION_READ", async () => {
        const eventBus = new EventBus();
        const readEvents: ChatConversationReadEvent[] = [];
        eventBus.subscribe<ChatConversationReadEvent>(
            EVENT_TYPES.CHAT_CONVERSATION_READ,
            (payload) => {
                readEvents.push(payload);
            }
        );

        let updatedUserId: string | undefined;

        const mockConversationRepo = {
            findById: async () => ({
                id: CONVERSATION_ID,
                contextType: ChatContextType.ORDER,
                contextId: ORDER_ID,
                participants: [
                    {
                        userId: CUSTOMER_USER_ID,
                        role: ChatParticipantRole.CUSTOMER,
                        joinedAt: new Date(),
                    },
                    {
                        userId: PROVIDER_USER_ID,
                        role: ChatParticipantRole.PROVIDER,
                        joinedAt: new Date(),
                    },
                ],
                status: ConversationStatus.ACTIVE,
            }),
            updateParticipantLastRead: async (_convId: string, userId: string) => {
                updatedUserId = userId;
                return null;
            },
        } as unknown as IConversationRepository;

        const useCase = new MarkConversationReadUseCase(mockConversationRepo, eventBus);

        await assert.rejects(
            () =>
                useCase.execute({
                    conversationId: CONVERSATION_ID,
                    userId: STRANGER_USER_ID,
                }),
            (err: any) => err?.statusCode === 403
        );

        const result = await useCase.execute({
            conversationId: CONVERSATION_ID,
            userId: PROVIDER_USER_ID,
        });

        assert.strictEqual(updatedUserId, PROVIDER_USER_ID);
        assert.strictEqual(result.conversationId, CONVERSATION_ID);
        assert.strictEqual(readEvents.length, 1);
        assert.strictEqual(readEvents[0].readByUserId, PROVIDER_USER_ID);
    });

    test("5. SendMessageUseCase rejects new messages when the order is COMPLETED", async () => {
        const mockOrderRepo = {
            findById: async () => ({
                id: ORDER_ID,
                orderNumber: "REP-9001",
                providerId: { _id: PROVIDER_ID, userId: PROVIDER_USER_ID },
                customerId: CUSTOMER_USER_ID,
                status: OrderStatus.COMPLETED,
                payment: { status: "PAID" },
            }),
        } as unknown as OrderRepository;

        const conversation: Conversation = {
            id: CONVERSATION_ID,
            contextType: ChatContextType.ORDER,
            contextId: ORDER_ID,
            participants: [
                {
                    userId: CUSTOMER_USER_ID,
                    role: ChatParticipantRole.CUSTOMER,
                    joinedAt: new Date(),
                },
                {
                    userId: PROVIDER_USER_ID,
                    role: ChatParticipantRole.PROVIDER,
                    joinedAt: new Date(),
                },
            ],
            status: ConversationStatus.ACTIVE,
        };

        const mockConversationRepo = {
            findById: async () => conversation,
            syncParticipants: async (_id: string, _p: any, status: ConversationStatus) => ({
                ...conversation,
                status,
            }),
        } as unknown as IConversationRepository;

        const mockMessageRepo = {} as unknown as IChatMessageRepository;
        const registry = new ChatContextResolverRegistry([
            new OrderChatContextResolver(mockOrderRepo),
        ]);

        const useCase = new SendMessageUseCase(
            mockConversationRepo,
            mockMessageRepo,
            registry,
            createMockProfileLoader()
        );

        await assert.rejects(
            () =>
                useCase.execute({
                    conversationId: CONVERSATION_ID,
                    senderId: PROVIDER_USER_ID,
                    roles: [UserRole.USER, UserRole.PROVIDER],
                    content: "Hello after completion",
                }),
            (err: any) => err?.statusCode === 400
        );
    });
});
