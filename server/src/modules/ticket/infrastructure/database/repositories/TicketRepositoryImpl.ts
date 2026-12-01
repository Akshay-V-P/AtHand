import { isValidObjectId, Types } from "mongoose";
import { PaginatedResult } from "../../../../../shared/application/dtos/PaginatedResultDTO";
import {
    ITicketActivity,
    ITicketInternalNote,
    Ticket,
} from "../../../domain/entities/Ticket";
import { TicketPriority } from "../../../domain/enums/TicketPriority";
import { TicketReporterRole } from "../../../domain/enums/TicketReporterRole";
import { TicketStatus } from "../../../domain/enums/TicketStatus";
import {
    CreateTicketInput,
    ITicketRepository,
    TicketFilterOptions,
    TicketQueueStats,
} from "../../../domain/repositories/ITicketRepository";
import { TicketDbMapper } from "../mappers/TicketDbMapper";
import { TicketModel } from "../models/TicketModel";

export class TicketRepositoryImpl implements ITicketRepository {
    async create(input: CreateTicketInput): Promise<Ticket> {
        const doc = await TicketModel.create({
            ticketNumber: input.ticketNumber,
            reporterId: new Types.ObjectId(input.reporterId),
            reporterRole: input.reporterRole,
            category: input.category,
            referenceId: input.referenceId,
            referenceLabel: input.referenceLabel,
            referenceSnapshot: input.referenceSnapshot ?? {},
            counterpartyUserId:
                input.counterpartyUserId && isValidObjectId(input.counterpartyUserId)
                    ? new Types.ObjectId(input.counterpartyUserId)
                    : undefined,
            includeCounterpartyInChat: Boolean(input.includeCounterpartyInChat),
            subject: input.subject,
            description: input.description,
            attachments: input.attachments ?? [],
            priority: input.priority ?? TicketPriority.MEDIUM,
            status: input.status ?? TicketStatus.OPEN,
            activities: input.activities ?? [],
        });

        return TicketDbMapper.toDomain(doc);
    }

    async findById(id: string): Promise<Ticket | null> {
        if (!isValidObjectId(id)) return null;
        const doc = await TicketModel.findById(id).lean();
        return doc ? TicketDbMapper.toDomain(doc) : null;
    }

    async findByTicketNumber(ticketNumber: string): Promise<Ticket | null> {
        const doc = await TicketModel.findOne({ ticketNumber }).lean();
        return doc ? TicketDbMapper.toDomain(doc) : null;
    }

    private buildFilterQuery(
        base: Record<string, unknown>,
        options: TicketFilterOptions
    ): Record<string, unknown> {
        const query: Record<string, unknown> = { ...base };

        if (options.status) {
            query.status = options.status;
        }
        if (options.category) {
            query.category = options.category;
        }
        if (options.priority) {
            query.priority = options.priority;
        }
        if (options.reporterRole) {
            query.reporterRole = options.reporterRole;
        }
        if (options.unassignedOnly) {
            query.assignedAdminId = { $exists: false };
            query.$or = [
                { assignedAdminId: { $exists: false } },
                { assignedAdminId: null },
            ];
            delete query.assignedAdminId;
        } else if (options.assignedAdminId && isValidObjectId(options.assignedAdminId)) {
            query.assignedAdminId = new Types.ObjectId(options.assignedAdminId);
        }

        if (options.search && options.search.trim()) {
            const escaped = options.search
                .trim()
                .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(escaped, "i");
            const searchOr = [
                { ticketNumber: regex },
                { subject: regex },
                { referenceLabel: regex },
                { description: regex },
            ];
            if (query.$or) {
                query.$and = [{ $or: query.$or }, { $or: searchOr }];
                delete query.$or;
            } else {
                query.$or = searchOr;
            }
        }

        return query;
    }

    async findByReporterId(
        reporterId: string,
        options: TicketFilterOptions = {}
    ): Promise<PaginatedResult<Ticket>> {
        const page = Math.max(1, Number(options.page) || 1);
        const limit = Math.max(1, Math.min(50, Number(options.limit) || 15));
        const skip = (page - 1) * limit;

        if (!isValidObjectId(reporterId)) {
            return { items: [], totalItems: 0, page, limit, totalPages: 1 };
        }

        const filter = this.buildFilterQuery(
            { reporterId: new Types.ObjectId(reporterId) },
            options
        );

        const [docs, totalItems] = await Promise.all([
            TicketModel.find(filter)
                .sort({ updatedAt: -1, createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            TicketModel.countDocuments(filter),
        ]);

        return {
            items: docs.map((doc) => TicketDbMapper.toDomain(doc)),
            totalItems,
            page,
            limit,
            totalPages: Math.ceil(totalItems / limit) || 1,
        };
    }

    async findAccessibleForUser(
        userId: string,
        options: TicketFilterOptions = {}
    ): Promise<PaginatedResult<Ticket>> {
        const page = Math.max(1, Number(options.page) || 1);
        const limit = Math.max(1, Math.min(50, Number(options.limit) || 15));
        const skip = (page - 1) * limit;

        if (!isValidObjectId(userId)) {
            return { items: [], totalItems: 0, page, limit, totalPages: 1 };
        }

        const userObjectId = new Types.ObjectId(userId);
        let accessOr: Record<string, unknown>[];

        if (options.portalRole === TicketReporterRole.PROVIDER) {
            accessOr = [
                {
                    reporterId: userObjectId,
                    reporterRole: TicketReporterRole.PROVIDER,
                },
                {
                    counterpartyUserId: userObjectId,
                    includeCounterpartyInChat: true,
                    reporterRole: TicketReporterRole.CUSTOMER,
                },
            ];
        } else if (options.portalRole === TicketReporterRole.CUSTOMER) {
            accessOr = [
                {
                    reporterId: userObjectId,
                    reporterRole: TicketReporterRole.CUSTOMER,
                },
                {
                    counterpartyUserId: userObjectId,
                    includeCounterpartyInChat: true,
                    reporterRole: TicketReporterRole.PROVIDER,
                },
            ];
        } else {
            accessOr = [
                { reporterId: userObjectId },
                { counterpartyUserId: userObjectId, includeCounterpartyInChat: true },
            ];
        }

        const filter = this.buildFilterQuery({ $or: accessOr }, options);

        const [docs, totalItems] = await Promise.all([
            TicketModel.find(filter)
                .sort({ updatedAt: -1, createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            TicketModel.countDocuments(filter),
        ]);

        return {
            items: docs.map((doc) => TicketDbMapper.toDomain(doc)),
            totalItems,
            page,
            limit,
            totalPages: Math.ceil(totalItems / limit) || 1,
        };
    }

    async findAllForAdmin(
        options: TicketFilterOptions = {}
    ): Promise<PaginatedResult<Ticket> & { stats: TicketQueueStats }> {
        const page = Math.max(1, Number(options.page) || 1);
        const limit = Math.max(1, Math.min(50, Number(options.limit) || 20));
        const skip = (page - 1) * limit;

        const filter = this.buildFilterQuery({}, options);

        const [docs, totalItems, statsAgg] = await Promise.all([
            TicketModel.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            TicketModel.countDocuments(filter),
            TicketModel.aggregate([
                {
                    $group: {
                        _id: null,
                        total: { $sum: 1 },
                        open: {
                            $sum: {
                                $cond: [{ $eq: ["$status", TicketStatus.OPEN] }, 1, 0],
                            },
                        },
                        working: {
                            $sum: {
                                $cond: [{ $eq: ["$status", TicketStatus.WORKING] }, 1, 0],
                            },
                        },
                        waitingOnUser: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$status", TicketStatus.WAITING_ON_USER] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        resolved: {
                            $sum: {
                                $cond: [{ $eq: ["$status", TicketStatus.RESOLVED] }, 1, 0],
                            },
                        },
                        closed: {
                            $sum: {
                                $cond: [{ $eq: ["$status", TicketStatus.CLOSED] }, 1, 0],
                            },
                        },
                        unassigned: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $eq: [{ $ifNull: ["$assignedAdminId", null] }, null] },
                                            { $ne: ["$status", TicketStatus.CLOSED] },
                                        ],
                                    },
                                    1,
                                    0,
                                ],
                            },
                        },
                        urgent: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $eq: ["$priority", TicketPriority.URGENT] },
                                            {
                                                $not: [
                                                    {
                                                        $in: [
                                                            "$status",
                                                            [
                                                                TicketStatus.RESOLVED,
                                                                TicketStatus.CLOSED,
                                                            ],
                                                        ],
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                    1,
                                    0,
                                ],
                            },
                        },
                    },
                },
            ]),
        ]);

        const rawStats = statsAgg[0] || {};
        const stats: TicketQueueStats = {
            total: rawStats.total || 0,
            open: rawStats.open || 0,
            working: rawStats.working || 0,
            waitingOnUser: rawStats.waitingOnUser || 0,
            resolved: rawStats.resolved || 0,
            closed: rawStats.closed || 0,
            unassigned: rawStats.unassigned || 0,
            urgent: rawStats.urgent || 0,
        };

        return {
            items: docs.map((doc) => TicketDbMapper.toDomain(doc)),
            totalItems,
            page,
            limit,
            totalPages: Math.ceil(totalItems / limit) || 1,
            stats,
        };
    }

    async updateById(
        id: string,
        updates: Partial<Ticket>,
        pushActivity?: ITicketActivity,
        pushInternalNote?: ITicketInternalNote
    ): Promise<Ticket | null> {
        if (!isValidObjectId(id)) return null;

        const setFields: Record<string, unknown> = {};
        if (updates.status !== undefined) setFields.status = updates.status;
        if (updates.priority !== undefined) setFields.priority = updates.priority;
        if (updates.assignedAdminId !== undefined) {
            setFields.assignedAdminId =
                updates.assignedAdminId && isValidObjectId(updates.assignedAdminId)
                    ? new Types.ObjectId(updates.assignedAdminId)
                    : null;
        }
        if (updates.assignedByAdminId !== undefined) {
            setFields.assignedByAdminId =
                updates.assignedByAdminId && isValidObjectId(updates.assignedByAdminId)
                    ? new Types.ObjectId(updates.assignedByAdminId)
                    : null;
        }
        if (updates.assignedAt !== undefined) setFields.assignedAt = updates.assignedAt;
        if (updates.resolutionSummary !== undefined) {
            setFields.resolutionSummary = updates.resolutionSummary;
        }
        if (updates.resolvedAt !== undefined) setFields.resolvedAt = updates.resolvedAt;
        if (updates.closedAt !== undefined) setFields.closedAt = updates.closedAt;
        if (updates.includeCounterpartyInChat !== undefined) {
            setFields.includeCounterpartyInChat = updates.includeCounterpartyInChat;
        }

        const updateQuery: Record<string, unknown> = {};
        if (Object.keys(setFields).length > 0) {
            updateQuery.$set = setFields;
        }

        const pushFields: Record<string, unknown> = {};
        if (pushActivity) pushFields.activities = pushActivity;
        if (pushInternalNote) pushFields.internalNotes = pushInternalNote;
        if (Object.keys(pushFields).length > 0) {
            updateQuery.$push = pushFields;
        }

        const updated = await TicketModel.findByIdAndUpdate(id, updateQuery, {
            new: true,
        }).lean();

        return updated ? TicketDbMapper.toDomain(updated) : null;
    }
}
