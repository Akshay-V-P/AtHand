import {
    ChatConversationReadEvent,
    ChatConversationUpdatedEvent,
    ChatMessageSentEvent,
} from "../../../../shared/events/EventPayloads";
import { SocketGateway } from "../../../../shared/infrastructure/services/realtime/SocketGateway";
import { SocketRoomManager } from "../../../../shared/infrastructure/services/realtime/SocketRoomManager";
import { IChatRealtimePublisher } from "../../domain/services/IChatRealtimePublisher";

export class SocketChatPublisher implements IChatRealtimePublisher {
    constructor(
        private readonly socketGateway: SocketGateway,
        private readonly roomManager: SocketRoomManager
    ) {}

    publishMessageSent(event: ChatMessageSentEvent): void {
        const conversationRoom = this.roomManager.getConversationRoom(event.conversationId);
        this.socketGateway.emitToRoom(conversationRoom, "chat:message:new", event);

        const uniqueUserIds = Array.from(
            new Set(event.participantUserIds.filter(Boolean))
        );
        for (const userId of uniqueUserIds) {
            this.socketGateway.emitToUser(userId, "chat:message:new", event);
        }
    }

    publishConversationRead(event: ChatConversationReadEvent): void {
        const conversationRoom = this.roomManager.getConversationRoom(event.conversationId);
        this.socketGateway.emitToRoom(conversationRoom, "chat:read", event);

        const uniqueUserIds = Array.from(
            new Set(event.participantUserIds.filter(Boolean))
        );
        for (const userId of uniqueUserIds) {
            this.socketGateway.emitToUser(userId, "chat:read", event);
        }
    }

    publishConversationUpdated(event: ChatConversationUpdatedEvent): void {
        const conversationRoom = this.roomManager.getConversationRoom(event.conversationId);
        this.socketGateway.emitToRoom(conversationRoom, "chat:conversation:updated", event);

        const uniqueUserIds = Array.from(
            new Set(event.participantUserIds.filter(Boolean))
        );
        for (const userId of uniqueUserIds) {
            this.socketGateway.emitToUser(userId, "chat:conversation:updated", event);
        }
    }
}
