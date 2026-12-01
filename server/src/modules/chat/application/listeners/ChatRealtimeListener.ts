import {
    ChatConversationReadEvent,
    ChatConversationUpdatedEvent,
    ChatMessageSentEvent,
} from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { IChatRealtimePublisher } from "../../domain/services/IChatRealtimePublisher";

export class ChatRealtimeListener {
    constructor(
        private readonly eventBus: IEventBus,
        private readonly publisher: IChatRealtimePublisher
    ) {}

    register(): void {
        this.eventBus.subscribe<ChatMessageSentEvent>(
            EVENT_TYPES.CHAT_MESSAGE_SENT,
            this.handleMessageSent
        );
        this.eventBus.subscribe<ChatConversationReadEvent>(
            EVENT_TYPES.CHAT_CONVERSATION_READ,
            this.handleConversationRead
        );
        this.eventBus.subscribe<ChatConversationUpdatedEvent>(
            EVENT_TYPES.CHAT_CONVERSATION_UPDATED,
            this.handleConversationUpdated
        );
    }

    private handleMessageSent = (event: ChatMessageSentEvent): void => {
        try {
            this.publisher.publishMessageSent(event);
        } catch (error) {
            console.error("Failed to publish chat:message:new event", error);
        }
    };

    private handleConversationRead = (event: ChatConversationReadEvent): void => {
        try {
            this.publisher.publishConversationRead(event);
        } catch (error) {
            console.error("Failed to publish chat:read event", error);
        }
    };

    private handleConversationUpdated = (event: ChatConversationUpdatedEvent): void => {
        try {
            this.publisher.publishConversationUpdated(event);
        } catch (error) {
            console.error("Failed to publish chat:conversation:updated event", error);
        }
    };
}
