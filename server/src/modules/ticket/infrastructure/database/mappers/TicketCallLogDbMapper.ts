import { TicketCallLog } from "../../../domain/entities/TicketCallLog";

export class TicketCallLogDbMapper {
    static toDomain(doc: any): TicketCallLog {
        return {
            id: doc._id?.toString ? doc._id.toString() : String(doc._id || doc.id),
            ticketId: doc.ticketId?.toString
                ? doc.ticketId.toString()
                : String(doc.ticketId),
            actorId: doc.actorId?.toString
                ? doc.actorId.toString()
                : String(doc.actorId),
            actorRole: doc.actorRole,
            targetUserId: doc.targetUserId?.toString
                ? doc.targetUserId.toString()
                : doc.targetUserId ?? undefined,
            targetRole: doc.targetRole ?? undefined,
            phoneNumber: doc.phoneNumber,
            callType: doc.callType,
            outcome: doc.outcome,
            preferredTime: doc.preferredTime ?? undefined,
            durationSeconds:
                typeof doc.durationSeconds === "number"
                    ? doc.durationSeconds
                    : undefined,
            notes: doc.notes ?? undefined,
            createdAt: doc.createdAt ? new Date(doc.createdAt) : undefined,
            updatedAt: doc.updatedAt ? new Date(doc.updatedAt) : undefined,
        };
    }
}
