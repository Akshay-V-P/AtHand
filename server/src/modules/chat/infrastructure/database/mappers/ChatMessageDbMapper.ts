import { ChatMessage } from "../../../domain/entities/ChatMessage";

export class ChatMessageDbMapper {
    static toDomain(doc: any): ChatMessage {
        return {
            id: doc._id?.toString ? doc._id.toString() : String(doc._id || doc.id),
            conversationId: doc.conversationId?.toString
                ? doc.conversationId.toString()
                : String(doc.conversationId),
            senderId: doc.senderId?.toString
                ? doc.senderId.toString()
                : String(doc.senderId),
            senderRole: doc.senderRole,
            messageType: doc.messageType,
            content: doc.content ?? "",
            attachments: Array.isArray(doc.attachments)
                ? doc.attachments.map((att: any) => ({
                      key: att.key,
                      fileName: att.fileName,
                      mimeType: att.mimeType,
                  }))
                : undefined,
            clientMessageId: doc.clientMessageId ?? undefined,
            createdAt: doc.createdAt ? new Date(doc.createdAt) : undefined,
            updatedAt: doc.updatedAt ? new Date(doc.updatedAt) : undefined,
        };
    }
}
