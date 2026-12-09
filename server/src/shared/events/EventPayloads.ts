import { UserRole } from "../../modules/auth/domain/enum/UserRole";

export interface WalletCreditedEvent {
    userId: string;
    amount: number;
    transactionId: string;
    balanceAfter: number;
    recipientRole?: UserRole;
}

export interface OrderStatusEvent {
    userId: string;
    status: string;
    orderNumber?: string;
    recipientRole?: UserRole;
    type?: string;
    title?: string;
    message?: string;
    data?: Record<string, unknown>;
}

export interface AdminNotificationEvent {
    type?: string;
    title: string;
    message: string;
    data?: Record<string, unknown>;
}

export type RealtimeSyncAction =
    | "CREATED"
    | "UPDATED"
    | "CANCELLED"
    | "ACCEPTED"
    | "REJECTED";

export interface ServiceRequestSyncEvent {
    userIds: string[];
    action: RealtimeSyncAction;
    requestId: string;
    status?: string;
}

export interface QuoteSyncEvent {
    userIds: string[];
    action: RealtimeSyncAction;
    requestId: string;
    quoteId?: string;
    status?: string;
}

export interface OrderSyncEvent {
    userIds: string[];
    action: RealtimeSyncAction;
    orderId: string;
    requestId?: string;
    status?: string;
}

export interface ChatMessageEventPayload {
    id: string;
    conversationId: string;
    senderId: string;
    senderRole: string;
    senderName?: string;
    messageType: string;
    content: string;
    attachments?: Array<{
        key: string;
        fileName?: string;
        mimeType?: string;
    }>;
    clientMessageId?: string;
    createdAt: string;
}

export interface ChatMessageSentEvent {
    conversationId: string;
    contextType: string;
    contextId: string;
    participantUserIds: string[];
    message: ChatMessageEventPayload;
}

export interface ChatConversationReadEvent {
    conversationId: string;
    contextType: string;
    contextId: string;
    participantUserIds: string[];
    readByUserId: string;
    readAt: string;
}

export interface ChatConversationUpdatedEvent {
    conversationId: string;
    contextType: string;
    contextId: string;
    participantUserIds: string[];
    status: string;
    isWritable: boolean;
    metadata?: Record<string, unknown>;
}

export interface TicketSyncEvent {
    userIds: string[];
    action: RealtimeSyncAction;
    ticketId: string;
    status?: string;
    assignedAdminId?: string;
}
