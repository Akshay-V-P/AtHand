import { ChatMessage } from "../../domain/entities/ChatMessage";
import { Conversation } from "../../domain/entities/Conversation";
import { ChatParticipantRole } from "../../domain/enums/ChatParticipantRole";
import { ConversationStatus } from "../../domain/enums/ConversationStatus";
import {
    ChatMessageResponseDTO,
    ConversationResponseDTO,
} from "../dtos/ChatDTOs";
import { ParticipantProfileDTO } from "../ports/IParticipantProfileLoader";

export class ChatMapper {
    static toMessageDTO(
        message: ChatMessage,
        senderName?: string
    ): ChatMessageResponseDTO {
        return {
            id: message.id || "",
            conversationId: message.conversationId,
            senderId: message.senderId,
            senderRole: message.senderRole,
            ...(senderName ? { senderName } : {}),
            messageType: message.messageType,
            content: message.content,
            ...(message.attachments && message.attachments.length > 0
                ? { attachments: message.attachments }
                : {}),
            ...(message.clientMessageId ? { clientMessageId: message.clientMessageId } : {}),
            createdAt: (message.createdAt ?? new Date()).toISOString(),
        };
    }

    static toConversationDTO(
        conversation: Conversation,
        options: {
            participants: ParticipantProfileDTO[];
            unreadCount: number;
            viewerRole?: ChatParticipantRole;
            isWritable?: boolean;
            title?: string;
            subtitle?: string;
        }
    ): ConversationResponseDTO {
        const meta = (conversation.metadata || {}) as Record<string, unknown>;
        const fallbackTitle =
            typeof meta.orderNumber === "string"
                ? `Order #${meta.orderNumber}`
                : `${conversation.contextType} Chat`;
        const fallbackSubtitle =
            typeof meta.requestTitle === "string"
                ? meta.requestTitle
                : typeof meta.providerBusinessName === "string"
                ? meta.providerBusinessName
                : undefined;

        const isWritable =
            options.isWritable ?? conversation.status === ConversationStatus.ACTIVE;

        return {
            id: conversation.id || "",
            contextType: conversation.contextType,
            contextId: conversation.contextId,
            status: conversation.status,
            isWritable,
            viewerRole: options.viewerRole,
            title: options.title || fallbackTitle,
            subtitle: options.subtitle ?? fallbackSubtitle,
            participants: options.participants,
            lastMessage: conversation.lastMessage
                ? {
                      content: conversation.lastMessage.content,
                      senderId: conversation.lastMessage.senderId,
                      senderRole: conversation.lastMessage.senderRole,
                      messageType: conversation.lastMessage.messageType,
                      createdAt: conversation.lastMessage.createdAt.toISOString(),
                  }
                : undefined,
            unreadCount: options.unreadCount,
            metadata: conversation.metadata,
            createdAt: conversation.createdAt?.toISOString(),
            updatedAt: conversation.updatedAt?.toISOString(),
        };
    }
}
