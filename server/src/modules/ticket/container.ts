import { s3client } from "../../config/s3";
import { eventBus } from "../../shared/events";
import { SocketGateway } from "../../shared/infrastructure/services/realtime/SocketGateway";
import { adminAuthMiddleware, authMiddleware } from "../auth/container";
import {
    chatMessageRepository,
    contextResolverRegistry,
    conversationRepository,
} from "../chat/container";
import { createNotificationUseCase } from "../notification/container";
import { orderRepository } from "../order/container";
import { paymentRepository } from "../payment/container";
import {
    walletRepository,
    walletTransactionRepository,
} from "../wallet/container";
import { AddTicketInternalNoteUseCase } from "./application/usecases/AddTicketInternalNoteUseCase";
import { AssignTicketUseCase } from "./application/usecases/AssignTicketUseCase";
import { CreateTicketUploadUrlUseCase } from "./application/usecases/CreateTicketUploadUrlUseCase";
import { CreateTicketUseCase } from "./application/usecases/CreateTicketUseCase";
import { GetAdminAgentsUseCase } from "./application/usecases/GetAdminAgentsUseCase";
import { GetAdminTicketsUseCase } from "./application/usecases/GetAdminTicketsUseCase";
import { GetLinkableResourcesUseCase } from "./application/usecases/GetLinkableResourcesUseCase";
import { GetMyTicketsUseCase } from "./application/usecases/GetMyTicketsUseCase";
import { GetTicketByIdUseCase } from "./application/usecases/GetTicketByIdUseCase";
import { GetTicketCallLogsUseCase } from "./application/usecases/GetTicketCallLogsUseCase";
import { LogPhoneCallUseCase } from "./application/usecases/LogPhoneCallUseCase";
import { RequestCallbackUseCase } from "./application/usecases/RequestCallbackUseCase";
import { ToggleCounterpartyMediationUseCase } from "./application/usecases/ToggleCounterpartyMediationUseCase";
import { UpdateTicketPriorityUseCase } from "./application/usecases/UpdateTicketPriorityUseCase";
import { UpdateTicketStatusUseCase } from "./application/usecases/UpdateTicketStatusUseCase";
import { TicketCallLogRepositoryImpl } from "./infrastructure/database/repositories/TicketCallLogRepositoryImpl";
import { TicketRepositoryImpl } from "./infrastructure/database/repositories/TicketRepositoryImpl";
import { DisputeChatContextResolver } from "./infrastructure/resolvers/DisputeChatContextResolver";
import { TicketReferenceResolver } from "./infrastructure/resolvers/TicketReferenceResolver";
import { S3TicketMediaService } from "./infrastructure/services/S3TicketMediaService";
import { TicketChatSyncService } from "./infrastructure/services/TicketChatSyncService";
import { TicketNotifierAdapter } from "./infrastructure/services/TicketNotifierAdapter";
import { TicketUserDirectoryService } from "./infrastructure/services/TicketUserDirectoryService";
import { TicketController } from "./presentation/controllers/TicketController";
import { createTicketRoutes } from "./presentation/routes/ticket.routes";

const ticketRepository = new TicketRepositoryImpl();
const ticketCallLogRepository = new TicketCallLogRepositoryImpl();
const userDirectory = new TicketUserDirectoryService();
const ticketMediaService = new S3TicketMediaService(s3client);

const disputeChatContextResolver = new DisputeChatContextResolver(ticketRepository);
contextResolverRegistry.register(disputeChatContextResolver);

const ticketReferenceResolver = new TicketReferenceResolver(
    orderRepository,
    walletRepository,
    walletTransactionRepository,
    paymentRepository
);

const ticketChatSyncService = new TicketChatSyncService(
    conversationRepository,
    chatMessageRepository,
    disputeChatContextResolver,
    eventBus
);

const ticketNotifier = new TicketNotifierAdapter(
    eventBus,
    createNotificationUseCase
);

const createTicketUseCase = new CreateTicketUseCase(
    ticketRepository,
    ticketReferenceResolver,
    userDirectory,
    ticketNotifier,
    eventBus
);

const getMyTicketsUseCase = new GetMyTicketsUseCase(
    ticketRepository,
    userDirectory
);

const getTicketByIdUseCase = new GetTicketByIdUseCase(
    ticketRepository,
    userDirectory
);

const getLinkableResourcesUseCase = new GetLinkableResourcesUseCase(
    ticketReferenceResolver
);

const getAdminTicketsUseCase = new GetAdminTicketsUseCase(
    ticketRepository,
    userDirectory
);

const getAdminAgentsUseCase = new GetAdminAgentsUseCase(userDirectory);

const assignTicketUseCase = new AssignTicketUseCase(
    ticketRepository,
    userDirectory,
    ticketChatSyncService,
    ticketNotifier,
    eventBus
);

const updateTicketStatusUseCase = new UpdateTicketStatusUseCase(
    ticketRepository,
    userDirectory,
    ticketChatSyncService,
    ticketNotifier,
    eventBus
);

const updateTicketPriorityUseCase = new UpdateTicketPriorityUseCase(
    ticketRepository,
    userDirectory,
    eventBus
);

const addTicketInternalNoteUseCase = new AddTicketInternalNoteUseCase(
    ticketRepository,
    userDirectory
);

const toggleCounterpartyMediationUseCase = new ToggleCounterpartyMediationUseCase(
    ticketRepository,
    userDirectory,
    ticketChatSyncService,
    ticketNotifier,
    eventBus
);

const requestCallbackUseCase = new RequestCallbackUseCase(
    ticketRepository,
    ticketCallLogRepository,
    userDirectory,
    ticketChatSyncService,
    ticketNotifier,
    eventBus
);

const logPhoneCallUseCase = new LogPhoneCallUseCase(
    ticketRepository,
    ticketCallLogRepository,
    userDirectory,
    ticketChatSyncService,
    eventBus
);

const getTicketCallLogsUseCase = new GetTicketCallLogsUseCase(
    ticketRepository,
    ticketCallLogRepository,
    userDirectory
);

const createTicketUploadUrlUseCase = new CreateTicketUploadUrlUseCase(
    ticketMediaService
);

const ticketController = new TicketController(
    createTicketUseCase,
    getMyTicketsUseCase,
    getTicketByIdUseCase,
    getLinkableResourcesUseCase,
    getAdminTicketsUseCase,
    getAdminAgentsUseCase,
    assignTicketUseCase,
    updateTicketStatusUseCase,
    updateTicketPriorityUseCase,
    addTicketInternalNoteUseCase,
    toggleCounterpartyMediationUseCase,
    requestCallbackUseCase,
    logPhoneCallUseCase,
    getTicketCallLogsUseCase,
    createTicketUploadUrlUseCase
);

export function initializeTicketModule(socketGateway: SocketGateway) {
    ticketNotifier.setSocketGateway(socketGateway);
}

export { ticketRepository, disputeChatContextResolver };
export const ticketRoutes = createTicketRoutes(
    ticketController,
    authMiddleware,
    adminAuthMiddleware
);
