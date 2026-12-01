import { describe, test } from "node:test";
import assert from "node:assert";
import mongoose from "mongoose";
import { EventBus } from "../../shared/events/EventBus";
import { TicketSyncEvent } from "../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../shared/events/EventTypes";
import { UserRole } from "../auth/domain/enum/UserRole";
import { ChatContextType } from "../chat/domain/enums/ChatContextType";
import { ChatParticipantRole } from "../chat/domain/enums/ChatParticipantRole";
import { ConversationStatus } from "../chat/domain/enums/ConversationStatus";
import { OrderStatus } from "../order/domain/enums/OrderStatus";
import { OrderRepository } from "../order/infrastructure/database/repositories/OrderRepository";
import { IPaymentRepository } from "../payment/domain/interfaces/IPaymentRepository";
import { IWalletRepository } from "../wallet/domain/repositories/IWalletRepository";
import { IWalletTransactionRepository } from "../wallet/domain/repositories/IWalletTransactionRepository";
import { ITicketChatSyncService } from "./application/ports/ITicketChatSyncService";
import { ITicketNotifier } from "./application/ports/ITicketNotifier";
import { ITicketUserDirectory } from "./application/ports/ITicketUserDirectory";
import { AssignTicketUseCase } from "./application/usecases/AssignTicketUseCase";
import { CreateTicketUseCase } from "./application/usecases/CreateTicketUseCase";
import { GetMyTicketsUseCase } from "./application/usecases/GetMyTicketsUseCase";
import { GetTicketByIdUseCase } from "./application/usecases/GetTicketByIdUseCase";
import { GetTicketCallLogsUseCase } from "./application/usecases/GetTicketCallLogsUseCase";
import { LogPhoneCallUseCase } from "./application/usecases/LogPhoneCallUseCase";
import { RequestCallbackUseCase } from "./application/usecases/RequestCallbackUseCase";
import { ToggleCounterpartyMediationUseCase } from "./application/usecases/ToggleCounterpartyMediationUseCase";
import { UpdateTicketStatusUseCase } from "./application/usecases/UpdateTicketStatusUseCase";
import { Ticket } from "./domain/entities/Ticket";
import { TicketCallLog } from "./domain/entities/TicketCallLog";
import { TicketCallOutcome } from "./domain/enums/TicketCallOutcome";
import { TicketCallType } from "./domain/enums/TicketCallType";
import { TicketCategory } from "./domain/enums/TicketCategory";
import { TicketPriority } from "./domain/enums/TicketPriority";
import { TicketReporterRole } from "./domain/enums/TicketReporterRole";
import { TicketStatus } from "./domain/enums/TicketStatus";
import { ITicketCallLogRepository } from "./domain/repositories/ITicketCallLogRepository";
import { ITicketRepository } from "./domain/repositories/ITicketRepository";
import { DisputeChatContextResolver } from "./infrastructure/resolvers/DisputeChatContextResolver";
import { TicketReferenceResolver } from "./infrastructure/resolvers/TicketReferenceResolver";

const CUSTOMER_ID = new mongoose.Types.ObjectId().toString();
const PROVIDER_USER_ID = new mongoose.Types.ObjectId().toString();
const PROVIDER_ID = new mongoose.Types.ObjectId().toString();
const ADMIN_1_ID = new mongoose.Types.ObjectId().toString();
const ADMIN_2_ID = new mongoose.Types.ObjectId().toString();
const STRANGER_ID = new mongoose.Types.ObjectId().toString();
const ORDER_ID = new mongoose.Types.ObjectId().toString();
const TICKET_ID = new mongoose.Types.ObjectId().toString();

function createMockUserDirectory(): ITicketUserDirectory {
    return {
        getUserSummaries: async (ids) => {
            const map = new Map();
            for (const id of ids) {
                map.set(id, {
                    id,
                    name:
                        id === ADMIN_1_ID
                            ? "Admin One"
                            : id === ADMIN_2_ID
                            ? "Admin Two"
                            : id === PROVIDER_USER_ID
                            ? "Pro Tech"
                            : "Alex Customer",
                    email: "user@athand.test",
                    phone: "+919999999999",
                    avatarUrl: null,
                });
            }
            return map;
        },
        listActiveAdmins: async () => [
            { id: ADMIN_1_ID, name: "Admin One", avatarUrl: null },
            { id: ADMIN_2_ID, name: "Admin Two", avatarUrl: null },
        ],
        isActiveAdmin: async (id) => id === ADMIN_1_ID || id === ADMIN_2_ID,
    };
}

describe("Ticket & Dispute Resolution Test Suite", () => {
    test("1. TicketReferenceResolver & CreateTicketUseCase validate ownership and support ORDER + GENERAL categories", async () => {
        const eventBus = new EventBus();
        const syncEvents: TicketSyncEvent[] = [];
        eventBus.subscribe<TicketSyncEvent>(EVENT_TYPES.TICKET_SYNC, (e) => {
            syncEvents.push(e);
        });

        let adminNotified = false;
        const mockOrderRepo = {
            findById: async (id: string) =>
                id === ORDER_ID
                    ? {
                          id: ORDER_ID,
                          orderNumber: "REP-3001",
                          customerId: CUSTOMER_ID,
                          providerId: {
                              _id: PROVIDER_ID,
                              userId: PROVIDER_USER_ID,
                              businessName: "Pro Tech",
                          },
                          status: OrderStatus.COMPLETED,
                          finalAmount: 1499,
                      }
                    : null,
        } as unknown as OrderRepository;

        const resolver = new TicketReferenceResolver(
            mockOrderRepo,
            {} as IWalletRepository,
            {} as IWalletTransactionRepository,
            {} as IPaymentRepository
        );

        const createdTickets: Ticket[] = [];
        const mockTicketRepo = {
            create: async (input: any) => {
                const ticket: Ticket = {
                    id: TICKET_ID,
                    ticketNumber: input.ticketNumber,
                    reporterId: input.reporterId,
                    reporterRole: input.reporterRole,
                    category: input.category,
                    referenceId: input.referenceId,
                    referenceLabel: input.referenceLabel,
                    referenceSnapshot: input.referenceSnapshot,
                    counterpartyUserId: input.counterpartyUserId,
                    includeCounterpartyInChat: false,
                    subject: input.subject,
                    description: input.description,
                    attachments: input.attachments ?? [],
                    priority: input.priority,
                    status: input.status,
                    activities: input.activities ?? [],
                    internalNotes: [],
                };
                createdTickets.push(ticket);
                return ticket;
            },
        } as unknown as ITicketRepository;

        const notifier: ITicketNotifier = {
            notifyUser: async () => {},
            notifyAllAdmins: () => {
                adminNotified = true;
            },
        };

        const useCase = new CreateTicketUseCase(
            mockTicketRepo,
            resolver,
            createMockUserDirectory(),
            notifier,
            eventBus
        );

        await assert.rejects(
            () =>
                useCase.execute({
                    reporterId: STRANGER_ID,
                    reporterRole: TicketReporterRole.CUSTOMER,
                    category: TicketCategory.ORDER,
                    referenceId: ORDER_ID,
                    subject: "Not my order",
                    description: "Attempting to open a ticket on another user order",
                }),
            (err: any) => err?.statusCode === 403
        );

        const orderTicket = await useCase.execute({
            reporterId: CUSTOMER_ID,
            reporterRole: TicketReporterRole.CUSTOMER,
            category: TicketCategory.ORDER,
            referenceId: ORDER_ID,
            subject: "Warranty follow-up on repair",
            description: "Display flickers after repair was marked completed.",
            priority: TicketPriority.HIGH,
        });

        assert.strictEqual(orderTicket.category, TicketCategory.ORDER);
        assert.strictEqual(orderTicket.counterpartyUserId, PROVIDER_USER_ID);
        assert.strictEqual(orderTicket.status, TicketStatus.OPEN);
        assert.strictEqual(adminNotified, true);
        assert.strictEqual(syncEvents.length, 1);

        const generalTicket = await useCase.execute({
            reporterId: PROVIDER_USER_ID,
            reporterRole: TicketReporterRole.PROVIDER,
            category: TicketCategory.GENERAL,
            subject: "General schedule question",
            description: "How do I update my holiday availability schedule?",
        });

        assert.strictEqual(generalTicket.category, TicketCategory.GENERAL);
        assert.strictEqual(generalTicket.referenceLabel, "General Support");
        assert.strictEqual(createdTickets.length, 2);
    });

    test("2. AssignTicketUseCase validates admin role, moves OPEN -> WORKING, syncs chat, and notifies assignee", async () => {
        let ticketState: Ticket = {
            id: TICKET_ID,
            ticketNumber: "TKT-12345",
            reporterId: CUSTOMER_ID,
            reporterRole: TicketReporterRole.CUSTOMER,
            category: TicketCategory.PAYMENT,
            includeCounterpartyInChat: false,
            subject: "Double charge",
            description: "Payment debited twice",
            attachments: [],
            priority: TicketPriority.HIGH,
            status: TicketStatus.OPEN,
            activities: [],
            internalNotes: [],
        };

        let syncedAssignedAdminId: string | undefined;
        let systemMsgContent = "";
        let notifiedAdminId = "";

        const mockRepo = {
            findById: async () => ticketState,
            updateById: async (_id: string, updates: Partial<Ticket>, activity: any) => {
                ticketState = {
                    ...ticketState,
                    ...updates,
                    activities: activity
                        ? [...ticketState.activities, activity]
                        : ticketState.activities,
                };
                return ticketState;
            },
        } as unknown as ITicketRepository;

        const chatSync: ITicketChatSyncService = {
            syncTicketConversation: async (t) => {
                syncedAssignedAdminId = t.assignedAdminId;
            },
            appendSystemMessage: async ({ content }) => {
                systemMsgContent = content;
            },
        };

        const notifier: ITicketNotifier = {
            notifyUser: async ({ userId }) => {
                notifiedAdminId = userId;
            },
            notifyAllAdmins: () => {},
        };

        const useCase = new AssignTicketUseCase(
            mockRepo,
            createMockUserDirectory(),
            chatSync,
            notifier
        );

        await assert.rejects(
            () =>
                useCase.execute({
                    ticketId: TICKET_ID,
                    assignedAdminId: STRANGER_ID,
                    assignedByAdminId: ADMIN_1_ID,
                }),
            (err: any) => err?.statusCode === 400
        );

        const assigned = await useCase.execute({
            ticketId: TICKET_ID,
            assignedAdminId: ADMIN_2_ID,
            assignedByAdminId: ADMIN_1_ID,
        });

        assert.strictEqual(assigned.assignedAdminId, ADMIN_2_ID);
        assert.strictEqual(assigned.status, TicketStatus.WORKING);
        assert.strictEqual(syncedAssignedAdminId, ADMIN_2_ID);
        assert.strictEqual(notifiedAdminId, ADMIN_2_ID);
        assert.ok(systemMsgContent.includes("Admin Two"));
    });

    test("3. UpdateTicketStatusUseCase enforces reporter transitions and locks chat on CLOSED", async () => {
        let ticketState: Ticket = {
            id: TICKET_ID,
            ticketNumber: "TKT-55555",
            reporterId: CUSTOMER_ID,
            reporterRole: TicketReporterRole.CUSTOMER,
            category: TicketCategory.WALLET,
            includeCounterpartyInChat: false,
            subject: "Wallet refund",
            description: "Checking refund credit",
            attachments: [],
            priority: TicketPriority.MEDIUM,
            status: TicketStatus.RESOLVED,
            assignedAdminId: ADMIN_1_ID,
            activities: [],
            internalNotes: [],
        };

        let syncedStatus: TicketStatus | undefined;

        const mockRepo = {
            findById: async () => ticketState,
            updateById: async (_id: string, updates: Partial<Ticket>, activity: any) => {
                ticketState = {
                    ...ticketState,
                    ...updates,
                    activities: activity
                        ? [...ticketState.activities, activity]
                        : ticketState.activities,
                };
                return ticketState;
            },
        } as unknown as ITicketRepository;

        const chatSync: ITicketChatSyncService = {
            syncTicketConversation: async (t) => {
                syncedStatus = t.status;
            },
            appendSystemMessage: async () => {},
        };

        const notifier: ITicketNotifier = {
            notifyUser: async () => {},
            notifyAllAdmins: () => {},
        };

        const useCase = new UpdateTicketStatusUseCase(
            mockRepo,
            createMockUserDirectory(),
            chatSync,
            notifier
        );

        await assert.rejects(
            () =>
                useCase.execute({
                    ticketId: TICKET_ID,
                    actorId: CUSTOMER_ID,
                    isAdmin: false,
                    status: TicketStatus.WORKING,
                }),
            (err: any) => err?.statusCode === 400
        );

        const closed = await useCase.execute({
            ticketId: TICKET_ID,
            actorId: CUSTOMER_ID,
            isAdmin: false,
            status: TicketStatus.CLOSED,
            reason: "Confirmed resolved",
        });

        assert.strictEqual(closed.status, TicketStatus.CLOSED);
        assert.strictEqual(syncedStatus, TicketStatus.CLOSED);
    });

    test("4. DisputeChatContextResolver controls 2-way vs 3-way access and locks closed ticket chat", async () => {
        let ticketState: Ticket = {
            id: TICKET_ID,
            ticketNumber: "TKT-77777",
            reporterId: CUSTOMER_ID,
            reporterRole: TicketReporterRole.CUSTOMER,
            category: TicketCategory.ORDER,
            counterpartyUserId: PROVIDER_USER_ID,
            includeCounterpartyInChat: false,
            assignedAdminId: ADMIN_1_ID,
            subject: "Order quality dispute",
            description: "Need admin mediation",
            attachments: [],
            priority: TicketPriority.HIGH,
            status: TicketStatus.WORKING,
            activities: [],
            internalNotes: [],
        };

        const mockRepo = {
            findById: async () => ticketState,
        } as unknown as ITicketRepository;

        const resolver = new DisputeChatContextResolver(mockRepo);
        assert.strictEqual(resolver.supports(ChatContextType.DISPUTE), true);

        const reporterCtx = await resolver.resolve(TICKET_ID, {
            userId: CUSTOMER_ID,
            roles: [UserRole.USER],
        });
        assert.strictEqual(reporterCtx.requesterRole, ChatParticipantRole.CUSTOMER);
        assert.strictEqual(reporterCtx.isWritable, true);

        const adminCtx = await resolver.resolve(TICKET_ID, {
            userId: ADMIN_2_ID,
            roles: [UserRole.ADMIN],
        });
        assert.strictEqual(adminCtx.requesterRole, ChatParticipantRole.ADMIN);

        await assert.rejects(
            () =>
                resolver.resolve(TICKET_ID, {
                    userId: PROVIDER_USER_ID,
                    roles: [UserRole.USER, UserRole.PROVIDER],
                }),
            (err: any) => err?.statusCode === 403
        );

        ticketState = { ...ticketState, includeCounterpartyInChat: true };
        const mediatedCtx = await resolver.resolve(TICKET_ID, {
            userId: PROVIDER_USER_ID,
            roles: [UserRole.USER, UserRole.PROVIDER],
        });
        assert.strictEqual(mediatedCtx.requesterRole, ChatParticipantRole.PROVIDER);
        assert.strictEqual(mediatedCtx.participants.length, 3);

        ticketState = { ...ticketState, status: TicketStatus.CLOSED };
        const closedCtx = await resolver.resolve(TICKET_ID, {
            userId: CUSTOMER_ID,
            roles: [UserRole.USER],
        });
        assert.strictEqual(closedCtx.isWritable, false);
        assert.strictEqual(closedCtx.status, ConversationStatus.LOCKED);
    });

    test("5. RequestCallbackUseCase & LogPhoneCallUseCase persist call logs and append chat system messages", async () => {
        let ticketState: Ticket = {
            id: TICKET_ID,
            ticketNumber: "TKT-88888",
            reporterId: CUSTOMER_ID,
            reporterRole: TicketReporterRole.CUSTOMER,
            category: TicketCategory.ACCOUNT,
            includeCounterpartyInChat: false,
            assignedAdminId: ADMIN_1_ID,
            subject: "Account verification help",
            description: "Need phone assistance",
            attachments: [],
            priority: TicketPriority.MEDIUM,
            status: TicketStatus.WORKING,
            activities: [],
            internalNotes: [],
        };

        const logs: TicketCallLog[] = [];
        const chatMessages: string[] = [];

        const mockTicketRepo = {
            findById: async () => ticketState,
            updateById: async (_id: string, _updates: any, activity: any) => {
                if (activity) {
                    ticketState = {
                        ...ticketState,
                        activities: [...ticketState.activities, activity],
                    };
                }
                return ticketState;
            },
        } as unknown as ITicketRepository;

        const mockCallLogRepo = {
            create: async (input: any) => {
                const entry: TicketCallLog = {
                    id: `call_${logs.length + 1}`,
                    ...input,
                    createdAt: new Date(),
                };
                logs.push(entry);
                return entry;
            },
        } as unknown as ITicketCallLogRepository;

        const chatSync: ITicketChatSyncService = {
            syncTicketConversation: async () => {},
            appendSystemMessage: async ({ content }) => {
                chatMessages.push(content);
            },
        };

        const notifier: ITicketNotifier = {
            notifyUser: async () => {},
            notifyAllAdmins: () => {},
        };

        const callbackUseCase = new RequestCallbackUseCase(
            mockTicketRepo,
            mockCallLogRepo,
            createMockUserDirectory(),
            chatSync,
            notifier
        );

        const logCallUseCase = new LogPhoneCallUseCase(
            mockTicketRepo,
            mockCallLogRepo,
            createMockUserDirectory(),
            chatSync
        );

        const callbackResult = await callbackUseCase.execute({
            ticketId: TICKET_ID,
            userId: CUSTOMER_ID,
            phoneNumber: "+919876543210",
            preferredTime: "4 PM - 6 PM",
        });

        assert.strictEqual(callbackResult.callType, TicketCallType.CALLBACK_REQUEST);
        assert.strictEqual(callbackResult.outcome, TicketCallOutcome.REQUESTED);

        const loggedCall = await logCallUseCase.execute({
            ticketId: TICKET_ID,
            adminId: ADMIN_1_ID,
            targetRole: "CUSTOMER",
            phoneNumber: "+919876543210",
            callType: TicketCallType.OUTBOUND_PHONE,
            outcome: TicketCallOutcome.COMPLETED,
            durationSeconds: 180,
            notes: "Verified account details over phone",
        });

        assert.strictEqual(loggedCall.outcome, TicketCallOutcome.COMPLETED);
        assert.strictEqual(logs.length, 2);
        assert.strictEqual(chatMessages.length, 2);
        assert.strictEqual(ticketState.activities.length, 2);
        assert.ok(!chatMessages.some((m) => m.includes("+919876543210")));
        assert.ok(!ticketState.activities.some((a) => a.message.includes("+919876543210")));
    });

    test("6. User side hides contact details while Admin sees customer account name (even if user also owns a provider profile)", async () => {
        const dualRoleCustomerSummary = {
            id: CUSTOMER_ID,
            name: "Akshay Mukundan",
            email: "akshay@test.com",
            phone: "4546656556",
            providerPhone: "9999999999",
            businessName: "LOGIC Repairs",
            avatarUrl: null,
        };
        const providerSummary = {
            id: PROVIDER_USER_ID,
            name: "Provider Owner",
            email: "apple@test.com",
            phone: "1111111111",
            providerPhone: "8943189999",
            businessName: "Apple service",
            avatarUrl: null,
        };
        const dualUserDir: ITicketUserDirectory = {
            getUserSummaries: async (ids) => {
                const map = new Map();
                if (ids.includes(CUSTOMER_ID)) map.set(CUSTOMER_ID, dualRoleCustomerSummary);
                if (ids.includes(PROVIDER_USER_ID)) map.set(PROVIDER_USER_ID, providerSummary);
                if (ids.includes(ADMIN_1_ID)) {
                    map.set(ADMIN_1_ID, {
                        id: ADMIN_1_ID,
                        name: "Support Agent",
                        email: "support@athand.com",
                        phone: "7000000001",
                        avatarUrl: null,
                    });
                }
                return map;
            },
            listActiveAdmins: async () => [],
            isActiveAdmin: async () => true,
        };

        const orderTicket: Ticket = {
            id: TICKET_ID,
            ticketNumber: "TKT-90909",
            reporterId: CUSTOMER_ID,
            reporterRole: TicketReporterRole.CUSTOMER,
            category: TicketCategory.ORDER,
            counterpartyUserId: PROVIDER_USER_ID,
            includeCounterpartyInChat: true,
            assignedAdminId: ADMIN_1_ID,
            subject: "Order quality dispute",
            description: "Need support",
            attachments: [],
            priority: TicketPriority.HIGH,
            status: TicketStatus.WORKING,
            activities: [],
            internalNotes: [],
        };

        const callLogs: TicketCallLog[] = [
            {
                id: "call_customer_req",
                ticketId: TICKET_ID,
                actorId: CUSTOMER_ID,
                actorRole: "CUSTOMER",
                targetUserId: ADMIN_1_ID,
                targetRole: "ADMIN",
                phoneNumber: "4546656556",
                callType: TicketCallType.CALLBACK_REQUEST,
                outcome: TicketCallOutcome.REQUESTED,
                createdAt: new Date(),
            },
            {
                id: "call_admin_provider",
                ticketId: TICKET_ID,
                actorId: ADMIN_1_ID,
                actorRole: "ADMIN",
                targetUserId: PROVIDER_USER_ID,
                targetRole: "PROVIDER",
                phoneNumber: "8943189999",
                callType: TicketCallType.OUTBOUND_PHONE,
                outcome: TicketCallOutcome.COMPLETED,
                createdAt: new Date(),
            },
        ];

        const ticketRepo = {
            findById: async () => orderTicket,
        } as unknown as ITicketRepository;
        const callLogRepo = {
            findByTicketId: async () => callLogs,
        } as unknown as ITicketCallLogRepository;

        const getTicketUseCase = new GetTicketByIdUseCase(ticketRepo, dualUserDir);
        const getCallLogsUseCase = new GetTicketCallLogsUseCase(
            ticketRepo,
            callLogRepo,
            dualUserDir
        );

        // Admin receives contact info, and CUSTOMER keeps personal name & phone (not LOGIC Repairs)
        const adminTicket = await getTicketUseCase.execute({
            ticketId: TICKET_ID,
            requesterId: ADMIN_1_ID,
            isAdmin: true,
        });
        assert.strictEqual(adminTicket.reporter?.name, "Akshay Mukundan");
        assert.strictEqual(adminTicket.reporter?.businessName, undefined);
        assert.strictEqual(adminTicket.reporter?.phone, "4546656556");
        assert.strictEqual(adminTicket.counterparty?.businessName, "Apple service");
        assert.strictEqual(adminTicket.counterparty?.phone, "8943189999");

        // Customer / Provider viewers never receive contact phone/email fields
        const customerTicket = await getTicketUseCase.execute({
            ticketId: TICKET_ID,
            requesterId: CUSTOMER_ID,
            isAdmin: false,
        });
        assert.strictEqual(customerTicket.reporter?.phone, undefined);
        assert.strictEqual(customerTicket.reporter?.email, undefined);
        assert.strictEqual(customerTicket.counterparty?.phone, undefined);
        assert.strictEqual(customerTicket.counterparty?.email, undefined);
        assert.strictEqual(customerTicket.assignedAdmin?.phone, undefined);
        assert.strictEqual(customerTicket.reporter?.businessName, undefined);

        // Non-admin call logs never expose another entity's phone number
        const providerCallLogs = await getCallLogsUseCase.execute({
            ticketId: TICKET_ID,
            requesterId: PROVIDER_USER_ID,
            isAdmin: false,
        });
        assert.strictEqual(providerCallLogs.length, 1);
        assert.strictEqual(providerCallLogs[0].phoneNumber, undefined);

        const adminCallLogs = await getCallLogsUseCase.execute({
            ticketId: TICKET_ID,
            requesterId: ADMIN_1_ID,
            isAdmin: true,
        });
        assert.strictEqual(adminCallLogs.length, 2);
        assert.strictEqual(adminCallLogs[0].actorName, "Akshay Mukundan");
    });

    test("7. ToggleCounterpartyMediationUseCase surfaces invited tickets in GetMyTicketsUseCase for provider portal", async () => {
        const customerOrderTicket: Ticket = {
            id: TICKET_ID,
            ticketNumber: "TKT-77777",
            reporterId: CUSTOMER_ID,
            reporterRole: TicketReporterRole.CUSTOMER,
            category: TicketCategory.ORDER,
            counterpartyUserId: PROVIDER_USER_ID,
            includeCounterpartyInChat: false,
            assignedAdminId: ADMIN_1_ID,
            subject: "Damaged part after repair",
            description: "Need mediation",
            attachments: [],
            priority: TicketPriority.HIGH,
            status: TicketStatus.WORKING,
            activities: [],
            internalNotes: [],
        };

        let storedTicket: Ticket = { ...customerOrderTicket };
        let capturedPortalRole: TicketReporterRole | undefined;
        let sentNotification: any = null;

        const repo = {
            findById: async () => storedTicket,
            updateById: async (_id: string, updates: Partial<Ticket>, activity: any) => {
                storedTicket = {
                    ...storedTicket,
                    ...updates,
                    activities: activity
                        ? [...storedTicket.activities, activity]
                        : storedTicket.activities,
                };
                return storedTicket;
            },
            findAccessibleForUser: async (userId: string, options: any = {}) => {
                capturedPortalRole = options.portalRole;
                const matched = [storedTicket].filter((t) => {
                    if (options.portalRole === TicketReporterRole.PROVIDER) {
                        return (
                            (t.reporterId === userId &&
                                t.reporterRole === TicketReporterRole.PROVIDER) ||
                            (t.counterpartyUserId === userId &&
                                t.includeCounterpartyInChat &&
                                t.reporterRole === TicketReporterRole.CUSTOMER)
                        );
                    }
                    return (
                        t.reporterId === userId ||
                        (t.counterpartyUserId === userId &&
                            t.includeCounterpartyInChat)
                    );
                });
                return {
                    items: matched,
                    totalItems: matched.length,
                    page: 1,
                    limit: 12,
                    totalPages: 1,
                };
            },
        } as unknown as ITicketRepository;

        const chatSync: ITicketChatSyncService = {
            syncTicketConversation: async () => {},
            appendSystemMessage: async () => {},
        };

        const notifier: ITicketNotifier = {
            notifyUser: async (params) => {
                sentNotification = params;
            },
            notifyAllAdmins: () => {},
        };

        const getMyTickets = new GetMyTicketsUseCase(repo, createMockUserDirectory());
        const toggleMediation = new ToggleCounterpartyMediationUseCase(
            repo,
            createMockUserDirectory(),
            chatSync,
            notifier
        );

        // Before admin invites provider: not visible in provider portal
        const beforeList = await getMyTickets.execute({
            reporterId: PROVIDER_USER_ID,
            portalRole: TicketReporterRole.PROVIDER,
        });
        assert.strictEqual(beforeList.items.length, 0);
        assert.strictEqual(capturedPortalRole, TicketReporterRole.PROVIDER);

        // Admin enables 3-way mediation chat
        await toggleMediation.execute({
            ticketId: TICKET_ID,
            adminId: ADMIN_1_ID,
            includeCounterpartyInChat: true,
        });

        assert.strictEqual(sentNotification?.type, "TICKET_MEDIATION");
        assert.strictEqual(sentNotification?.data?.ticketId, TICKET_ID);

        // After admin invites provider: visible in provider portal with contact details hidden
        const afterList = await getMyTickets.execute({
            reporterId: PROVIDER_USER_ID,
            portalRole: TicketReporterRole.PROVIDER,
        });
        assert.strictEqual(afterList.items.length, 1);
        assert.strictEqual(afterList.items[0].id, TICKET_ID);
        assert.strictEqual(afterList.items[0].includeCounterpartyInChat, true);
        assert.strictEqual(afterList.items[0].reporter?.phone, undefined);
    });
});
