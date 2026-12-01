import { s3client } from "../../config/s3";
import { eventBus } from "../../shared/events";
import { SocketGateway } from "../../shared/infrastructure/services/realtime/SocketGateway";
import { SocketRoomManager } from "../../shared/infrastructure/services/realtime/SocketRoomManager";
import { SocketServer } from "../../shared/infrastructure/services/realtime/SocketServer";
import { authMiddleware } from "../auth/container";
import { orderRepository } from "../order/container";
import { ChatRealtimeListener } from "./application/listeners/ChatRealtimeListener";
import { OrderChatInitListener } from "./application/listeners/OrderChatInitListener";
import { CreateChatUploadUrlUseCase } from "./application/usecases/CreateChatUploadUrlUseCase";
import { GetConversationMessagesUseCase } from "./application/usecases/GetConversationMessagesUseCase";
import { GetOrCreateConversationUseCase } from "./application/usecases/GetOrCreateConversationUseCase";
import { GetUserConversationsUseCase } from "./application/usecases/GetUserConversationsUseCase";
import { MarkConversationReadUseCase } from "./application/usecases/MarkConversationReadUseCase";
import { SendMessageUseCase } from "./application/usecases/SendMessageUseCase";
import { VerifyConversationAccessUseCase } from "./application/usecases/VerifyConversationAccessUseCase";
import { ChatMessageRepositoryImpl } from "./infrastructure/database/repositories/ChatMessageRepositoryImpl";
import { ConversationRepositoryImpl } from "./infrastructure/database/repositories/ConversationRepositoryImpl";
import { SocketChatHandler } from "./infrastructure/realtime/SocketChatHandler";
import { SocketChatPublisher } from "./infrastructure/realtime/SocketChatPublisher";
import { ChatContextResolverRegistry } from "./infrastructure/resolvers/ChatContextResolverRegistry";
import { OrderChatContextResolver } from "./infrastructure/resolvers/OrderChatContextResolver";
import { ChatParticipantProfileLoader } from "./infrastructure/services/ChatParticipantProfileLoader";
import { S3ChatMediaService } from "./infrastructure/services/S3ChatMediaService";
import { ChatController } from "./presentation/controllers/ChatController";
import { createChatRoutes } from "./presentation/routes/chat.routes";

const conversationRepository = new ConversationRepositoryImpl();
const chatMessageRepository = new ChatMessageRepositoryImpl();
const participantProfileLoader = new ChatParticipantProfileLoader();
const chatMediaService = new S3ChatMediaService(s3client);

const orderChatContextResolver = new OrderChatContextResolver(orderRepository);
const contextResolverRegistry = new ChatContextResolverRegistry([
    orderChatContextResolver,
]);

const getOrCreateConversationUseCase = new GetOrCreateConversationUseCase(
    conversationRepository,
    chatMessageRepository,
    contextResolverRegistry,
    participantProfileLoader
);

const getUserConversationsUseCase = new GetUserConversationsUseCase(
    conversationRepository,
    chatMessageRepository,
    participantProfileLoader
);

const getConversationMessagesUseCase = new GetConversationMessagesUseCase(
    conversationRepository,
    chatMessageRepository,
    participantProfileLoader
);

const sendMessageUseCase = new SendMessageUseCase(
    conversationRepository,
    chatMessageRepository,
    contextResolverRegistry,
    participantProfileLoader,
    eventBus
);

const markConversationReadUseCase = new MarkConversationReadUseCase(
    conversationRepository,
    eventBus
);

const verifyConversationAccessUseCase = new VerifyConversationAccessUseCase(
    conversationRepository
);

const createChatUploadUrlUseCase = new CreateChatUploadUrlUseCase(chatMediaService);

const chatController = new ChatController(
    getOrCreateConversationUseCase,
    getUserConversationsUseCase,
    getConversationMessagesUseCase,
    sendMessageUseCase,
    markConversationReadUseCase,
    createChatUploadUrlUseCase
);

export function initializeChatModule(
    socketGateway: SocketGateway,
    roomManager: SocketRoomManager,
    socketServer: SocketServer
) {
    const publisher = new SocketChatPublisher(socketGateway, roomManager);
    const chatRealtimeListener = new ChatRealtimeListener(eventBus, publisher);
    const orderChatInitListener = new OrderChatInitListener(
        eventBus,
        conversationRepository,
        chatMessageRepository,
        orderChatContextResolver
    );
    const socketChatHandler = new SocketChatHandler(
        verifyConversationAccessUseCase,
        roomManager
    );

    chatRealtimeListener.register();
    orderChatInitListener.register();
    socketServer.onConnection(socketChatHandler.registerOnSocket);

    return {
        publisher,
        chatRealtimeListener,
        orderChatInitListener,
        socketChatHandler,
    };
}

export {
    conversationRepository,
    chatMessageRepository,
    contextResolverRegistry,
};
export const chatRoutes = createChatRoutes(chatController, authMiddleware);
