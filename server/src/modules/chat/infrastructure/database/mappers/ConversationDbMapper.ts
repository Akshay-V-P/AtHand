import { Conversation } from "../../../domain/entities/Conversation";

export class ConversationDbMapper {
    static toDomain(doc: any): Conversation {
        return {
            id: doc._id?.toString ? doc._id.toString() : String(doc._id || doc.id),
            contextType: doc.contextType,
            contextId: doc.contextId?.toString
                ? doc.contextId.toString()
                : String(doc.contextId),
            participants: Array.isArray(doc.participants)
                ? doc.participants.map((p: any) => ({
                      userId: p.userId?.toString ? p.userId.toString() : String(p.userId),
                      role: p.role,
                      joinedAt: p.joinedAt ? new Date(p.joinedAt) : new Date(),
                      lastReadAt: p.lastReadAt ? new Date(p.lastReadAt) : undefined,
                  }))
                : [],
            lastMessage: doc.lastMessage
                ? {
                      content: doc.lastMessage.content,
                      senderId: doc.lastMessage.senderId?.toString
                          ? doc.lastMessage.senderId.toString()
                          : String(doc.lastMessage.senderId),
                      senderRole: doc.lastMessage.senderRole,
                      messageType: doc.lastMessage.messageType,
                      createdAt: new Date(doc.lastMessage.createdAt),
                  }
                : undefined,
            status: doc.status,
            metadata: doc.metadata ?? {},
            createdAt: doc.createdAt ? new Date(doc.createdAt) : undefined,
            updatedAt: doc.updatedAt ? new Date(doc.updatedAt) : undefined,
        };
    }
}
