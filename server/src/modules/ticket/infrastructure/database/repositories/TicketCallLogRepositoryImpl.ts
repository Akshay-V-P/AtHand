import { isValidObjectId, Types } from "mongoose";
import { TicketCallLog } from "../../../domain/entities/TicketCallLog";
import {
    CreateTicketCallLogInput,
    ITicketCallLogRepository,
} from "../../../domain/repositories/ITicketCallLogRepository";
import { TicketCallLogDbMapper } from "../mappers/TicketCallLogDbMapper";
import { TicketCallLogModel } from "../models/TicketCallLogModel";

export class TicketCallLogRepositoryImpl implements ITicketCallLogRepository {
    async create(input: CreateTicketCallLogInput): Promise<TicketCallLog> {
        const doc = await TicketCallLogModel.create({
            ticketId: new Types.ObjectId(input.ticketId),
            actorId: new Types.ObjectId(input.actorId),
            actorRole: input.actorRole,
            targetUserId:
                input.targetUserId && isValidObjectId(input.targetUserId)
                    ? new Types.ObjectId(input.targetUserId)
                    : undefined,
            targetRole: input.targetRole,
            phoneNumber: input.phoneNumber,
            callType: input.callType,
            outcome: input.outcome,
            preferredTime: input.preferredTime,
            durationSeconds: input.durationSeconds,
            notes: input.notes,
        });

        return TicketCallLogDbMapper.toDomain(doc);
    }

    async findByTicketId(ticketId: string): Promise<TicketCallLog[]> {
        if (!isValidObjectId(ticketId)) return [];
        const docs = await TicketCallLogModel.find({
            ticketId: new Types.ObjectId(ticketId),
        })
            .sort({ createdAt: -1 })
            .lean();

        return docs.map((doc) => TicketCallLogDbMapper.toDomain(doc));
    }
}
