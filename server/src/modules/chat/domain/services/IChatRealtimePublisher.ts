import {
    ChatConversationReadEvent,
    ChatConversationUpdatedEvent,
    ChatMessageSentEvent,
} from "../../../../shared/events/EventPayloads";

export interface IChatRealtimePublisher {
    publishMessageSent(event: ChatMessageSentEvent): void;
    publishConversationRead(event: ChatConversationReadEvent): void;
    publishConversationUpdated(event: ChatConversationUpdatedEvent): void;
}
