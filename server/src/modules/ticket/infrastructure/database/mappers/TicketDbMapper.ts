import { Ticket } from "../../../domain/entities/Ticket";

export class TicketDbMapper {
    static toDomain(doc: any): Ticket {
        return {
            id: doc._id?.toString ? doc._id.toString() : String(doc._id || doc.id),
            ticketNumber: doc.ticketNumber,
            reporterId: doc.reporterId?.toString
                ? doc.reporterId.toString()
                : String(doc.reporterId),
            reporterRole: doc.reporterRole,
            category: doc.category,
            referenceId: doc.referenceId ?? undefined,
            referenceLabel: doc.referenceLabel ?? undefined,
            referenceSnapshot: doc.referenceSnapshot ?? {},
            counterpartyUserId: doc.counterpartyUserId?.toString
                ? doc.counterpartyUserId.toString()
                : doc.counterpartyUserId ?? undefined,
            includeCounterpartyInChat: Boolean(doc.includeCounterpartyInChat),
            subject: doc.subject,
            description: doc.description,
            attachments: Array.isArray(doc.attachments) ? doc.attachments : [],
            priority: doc.priority,
            status: doc.status,
            assignedAdminId: doc.assignedAdminId?.toString
                ? doc.assignedAdminId.toString()
                : doc.assignedAdminId ?? undefined,
            assignedByAdminId: doc.assignedByAdminId?.toString
                ? doc.assignedByAdminId.toString()
                : doc.assignedByAdminId ?? undefined,
            assignedAt: doc.assignedAt ? new Date(doc.assignedAt) : undefined,
            resolutionSummary: doc.resolutionSummary ?? undefined,
            resolvedAt: doc.resolvedAt ? new Date(doc.resolvedAt) : undefined,
            closedAt: doc.closedAt ? new Date(doc.closedAt) : undefined,
            activities: Array.isArray(doc.activities)
                ? doc.activities.map((a: any) => ({
                      id: a._id?.toString ? a._id.toString() : a.id,
                      type: a.type,
                      actorId: a.actorId,
                      actorRole: a.actorRole,
                      actorName: a.actorName,
                      message: a.message,
                      metadata: a.metadata ?? {},
                      createdAt: new Date(a.createdAt),
                  }))
                : [],
            internalNotes: Array.isArray(doc.internalNotes)
                ? doc.internalNotes.map((n: any) => ({
                      id: n._id?.toString ? n._id.toString() : n.id,
                      authorId: n.authorId,
                      authorName: n.authorName,
                      content: n.content,
                      createdAt: new Date(n.createdAt),
                  }))
                : [],
            createdAt: doc.createdAt ? new Date(doc.createdAt) : undefined,
            updatedAt: doc.updatedAt ? new Date(doc.updatedAt) : undefined,
        };
    }
}
