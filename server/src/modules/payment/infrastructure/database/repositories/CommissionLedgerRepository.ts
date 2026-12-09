import {
    CommissionLedgerFilter,
    ICommissionLedgerRepository,
    PaginatedCommissionLedgerResult,
    PaginatedTopProvidersResult,
    PlatformFinancialSummary,
    TopProvidersFilter,
    TopProvidersSortBy,
} from "../../../domain/interfaces/ICommissionLedgerRepository";
import { CommissionChargeType, PlatformCommissionLedger } from "../../../domain/entities/PlatformCommissionLedger";
import { PlatformCommissionLedgerModel } from "../models/PlatformCommissionLedgerModel";

const SORT_FIELD_MAP: Record<TopProvidersSortBy, Record<string, 1 | -1>> = {
    providerEarnings: { totalProviderEarnings: -1, totalCommissionAmount: -1, _id: 1 },
    commissionAmount: { totalCommissionAmount: -1, totalProviderEarnings: -1, _id: 1 },
    grossAmount: { totalGrossAmount: -1, totalProviderEarnings: -1, _id: 1 },
    totalOrders: { totalOrders: -1, totalProviderEarnings: -1, _id: 1 },
};

const roundCurrency = (value: number | undefined): number =>
    Math.round((value || 0) * 100) / 100;

export class CommissionLedgerRepository implements ICommissionLedgerRepository {
    private mapToEntity(doc: any): PlatformCommissionLedger {
        return {
            id: doc._id.toString(),
            orderId: doc.orderId?.toString() || doc.orderId,
            chargeType: doc.chargeType || "ORDER_PAYMENT",
            paymentId: doc.paymentId?.toString() || doc.paymentId,
            providerId: doc.providerId?.toString() || doc.providerId,
            providerUserId: doc.providerUserId?.toString() || doc.providerUserId,
            categoryId: doc.categoryId?.toString() || doc.categoryId,
            categoryName: doc.categoryName,
            orderNumber: doc.orderNumber,
            paymentMethod: doc.paymentMethod,
            grossAmount: doc.grossAmount,
            commissionPercentage: doc.commissionPercentage,
            commissionAmount: doc.commissionAmount,
            providerEarnings: doc.providerEarnings,
            currency: doc.currency,
            status: doc.status,
            refundedAmount: doc.refundedAmount || 0,
            partsAmount: doc.partsAmount,
            labourAmount: doc.labourAmount,
            partsCommissionPercentage: doc.partsCommissionPercentage,
            labourCommissionPercentage: doc.labourCommissionPercentage,
            partsCommissionAmount: doc.partsCommissionAmount,
            labourCommissionAmount: doc.labourCommissionAmount,
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt,
        };
    }

    async create(data: Omit<PlatformCommissionLedger, "id">): Promise<PlatformCommissionLedger> {
        const doc = new PlatformCommissionLedgerModel({
            ...data,
            chargeType: data.chargeType || "ORDER_PAYMENT",
        });
        try {
            const saved = await doc.save();
            return this.mapToEntity(saved);
        } catch (err: any) {
            // Migrate legacy single-field unique index `orderId_1` if present in existing MongoDB collections
            if (err?.code === 11000 && String(err?.message || "").includes("orderId_1")) {
                try {
                    await PlatformCommissionLedgerModel.collection.dropIndex("orderId_1");
                    const retryDoc = new PlatformCommissionLedgerModel({
                        ...data,
                        chargeType: data.chargeType || "ORDER_PAYMENT",
                    });
                    const saved = await retryDoc.save();
                    return this.mapToEntity(saved);
                } catch {
                    throw err;
                }
            }
            throw err;
        }
    }

    async findById(id: string): Promise<PlatformCommissionLedger | null> {
        const doc = await PlatformCommissionLedgerModel.findById(id).exec();
        return doc ? this.mapToEntity(doc) : null;
    }

    async findByOrderId(orderId: string): Promise<PlatformCommissionLedger | null> {
        const doc = await PlatformCommissionLedgerModel.findOne({ orderId }).exec();
        return doc ? this.mapToEntity(doc) : null;
    }

    async findByOrderIdAndChargeType(
        orderId: string,
        chargeType: CommissionChargeType
    ): Promise<PlatformCommissionLedger | null> {
        const query: Record<string, any> =
            chargeType === "ORDER_PAYMENT"
                ? { orderId, $or: [{ chargeType: "ORDER_PAYMENT" }, { chargeType: { $exists: false } }] }
                : { orderId, chargeType };
        const doc = await PlatformCommissionLedgerModel.findOne(query).exec();
        return doc ? this.mapToEntity(doc) : null;
    }

    async findByPaymentId(paymentId: string): Promise<PlatformCommissionLedger | null> {
        const doc = await PlatformCommissionLedgerModel.findOne({ paymentId }).exec();
        return doc ? this.mapToEntity(doc) : null;
    }

    async update(id: string, data: Partial<PlatformCommissionLedger>): Promise<PlatformCommissionLedger | null> {
        const updated = await PlatformCommissionLedgerModel.findByIdAndUpdate(
            id,
            { $set: data },
            { new: true }
        ).exec();
        return updated ? this.mapToEntity(updated) : null;
    }

    async findAll(filter: CommissionLedgerFilter): Promise<PaginatedCommissionLedgerResult> {
        const query: any = {};

        if (filter.categoryId) {
            query.categoryId = filter.categoryId;
        }

        if (filter.providerId) {
            query.providerId = filter.providerId;
        }

        if (filter.status) {
            query.status = filter.status;
        }

        if (filter.startDate || filter.endDate) {
            query.createdAt = {};
            if (filter.startDate) {
                query.createdAt.$gte = filter.startDate;
            }
            if (filter.endDate) {
                query.createdAt.$lte = filter.endDate;
            }
        }

        if (filter.search) {
            query.$or = [
                { orderNumber: { $regex: filter.search, $options: "i" } },
                { categoryName: { $regex: filter.search, $options: "i" } },
            ];
        }

        const page = Math.max(1, filter.page || 1);
        const limit = Math.max(1, Math.min(100, filter.limit || 10));
        const skip = (page - 1) * limit;

        const [docs, total] = await Promise.all([
            PlatformCommissionLedgerModel.find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),
            PlatformCommissionLedgerModel.countDocuments(query).exec(),
        ]);

        return {
            items: docs.map((d) => this.mapToEntity(d)),
            total,
            page,
            totalPages: Math.ceil(total / limit) || 1,
        };
    }

    async getFinancialSummary(startDate?: Date, endDate?: Date): Promise<PlatformFinancialSummary> {
        const match: any = {};
        if (startDate || endDate) {
            match.createdAt = {};
            if (startDate) match.createdAt.$gte = startDate;
            if (endDate) match.createdAt.$lte = endDate;
        }

        const result = await PlatformCommissionLedgerModel.aggregate([
            { $match: match },
            {
                $group: {
                    _id: null,
                    totalGrossAmount: { $sum: "$grossAmount" },
                    totalCommissionAmount: { $sum: "$commissionAmount" },
                    totalProviderEarnings: { $sum: "$providerEarnings" },
                    totalRefundedAmount: { $sum: "$refundedAmount" },
                    totalPartsAmount: { $sum: { $ifNull: ["$partsAmount", 0] } },
                    totalLabourAmount: { $sum: { $ifNull: ["$labourAmount", 0] } },
                    totalPartsCommissionAmount: { $sum: { $ifNull: ["$partsCommissionAmount", 0] } },
                    totalLabourCommissionAmount: { $sum: { $ifNull: ["$labourCommissionAmount", 0] } },
                    totalAllocations: { $sum: 1 },
                },
            },
        ]).exec();

        if (result.length === 0) {
            return {
                totalGrossAmount: 0,
                totalCommissionAmount: 0,
                totalProviderEarnings: 0,
                totalAllocations: 0,
                totalRefundedAmount: 0,
                totalPartsAmount: 0,
                totalLabourAmount: 0,
                totalPartsCommissionAmount: 0,
                totalLabourCommissionAmount: 0,
            };
        }

        const r = result[0];
        return {
            totalGrossAmount: roundCurrency(r.totalGrossAmount),
            totalCommissionAmount: roundCurrency(r.totalCommissionAmount),
            totalProviderEarnings: roundCurrency(r.totalProviderEarnings),
            totalRefundedAmount: roundCurrency(r.totalRefundedAmount),
            totalPartsAmount: roundCurrency(r.totalPartsAmount),
            totalLabourAmount: roundCurrency(r.totalLabourAmount),
            totalPartsCommissionAmount: roundCurrency(r.totalPartsCommissionAmount),
            totalLabourCommissionAmount: roundCurrency(r.totalLabourCommissionAmount),
            totalAllocations: r.totalAllocations || 0,
        };
    }

    async getTopProviders(filter: TopProvidersFilter): Promise<PaginatedTopProvidersResult> {
        const match: Record<string, any> = {};
        if (filter.startDate || filter.endDate) {
            match.createdAt = {};
            if (filter.startDate) match.createdAt.$gte = filter.startDate;
            if (filter.endDate) match.createdAt.$lte = filter.endDate;
        }

        const page = Math.max(1, filter.page || 1);
        const limit = Math.max(1, Math.min(50, filter.limit || 10));
        const skip = (page - 1) * limit;

        const pipeline: any[] = [];
        if (Object.keys(match).length > 0) {
            pipeline.push({ $match: match });
        }

        pipeline.push(
            {
                $group: {
                    _id: "$providerId",
                    providerUserId: { $first: "$providerUserId" },
                    totalOrders: { $sum: 1 },
                    totalGrossAmount: { $sum: "$grossAmount" },
                    totalProviderEarnings: { $sum: "$providerEarnings" },
                    totalCommissionAmount: { $sum: "$commissionAmount" },
                    totalRefundedAmount: { $sum: { $ifNull: ["$refundedAmount", 0] } },
                },
            },
            {
                $lookup: {
                    from: "providers",
                    localField: "_id",
                    foreignField: "_id",
                    as: "providerDoc",
                },
            },
            {
                $unwind: {
                    path: "$providerDoc",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $lookup: {
                    from: "users",
                    localField: "providerUserId",
                    foreignField: "_id",
                    as: "userDoc",
                },
            },
            {
                $unwind: {
                    path: "$userDoc",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $addFields: {
                    businessName: {
                        $ifNull: [
                            "$providerDoc.businessName",
                            { $ifNull: ["$userDoc.name", "Unknown Provider"] },
                        ],
                    },
                    contactPerson: { $ifNull: ["$providerDoc.contactPerson", "$userDoc.name"] },
                    email: { $ifNull: ["$providerDoc.email", "$userDoc.email"] },
                    profilePhotoUrl: "$userDoc.profilePhotoUrl",
                    city: "$providerDoc.location.address.city",
                    status: "$providerDoc.status",
                },
            }
        );

        if (filter.search && filter.search.trim()) {
            const escaped = filter.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = { $regex: escaped, $options: "i" };
            pipeline.push({
                $match: {
                    $or: [
                        { businessName: regex },
                        { contactPerson: regex },
                        { email: regex },
                        { city: regex },
                    ],
                },
            });
        }

        const sortStage =
            SORT_FIELD_MAP[filter.sortBy || "providerEarnings"] ||
            SORT_FIELD_MAP.providerEarnings;
        pipeline.push({ $sort: sortStage });

        pipeline.push({
            $facet: {
                metadata: [{ $count: "total" }],
                items: [
                    { $skip: skip },
                    { $limit: limit },
                    {
                        $project: {
                            _id: 0,
                            providerId: { $toString: "$_id" },
                            providerUserId: { $toString: "$providerUserId" },
                            businessName: 1,
                            contactPerson: 1,
                            email: 1,
                            profilePhotoUrl: 1,
                            city: 1,
                            status: 1,
                            totalOrders: 1,
                            totalGrossAmount: 1,
                            totalProviderEarnings: 1,
                            totalCommissionAmount: 1,
                            totalRefundedAmount: 1,
                        },
                    },
                ],
            },
        });

        const [aggregated] = await PlatformCommissionLedgerModel.aggregate(pipeline).exec();
        const total = aggregated?.metadata?.[0]?.total || 0;
        const rawItems = aggregated?.items || [];

        const items = rawItems.map((item: any) => {
            const totalGrossAmount = roundCurrency(item.totalGrossAmount);
            const totalCommissionAmount = roundCurrency(item.totalCommissionAmount);
            const totalProviderEarnings = roundCurrency(item.totalProviderEarnings);
            const totalRefundedAmount = roundCurrency(item.totalRefundedAmount);
            const effectiveCommissionRate =
                totalGrossAmount > 0
                    ? Math.round((totalCommissionAmount / totalGrossAmount) * 1000) / 10
                    : 0;

            return {
                providerId: item.providerId,
                providerUserId: item.providerUserId,
                businessName: item.businessName || "Unknown Provider",
                contactPerson: item.contactPerson,
                email: item.email,
                profilePhotoUrl: item.profilePhotoUrl,
                city: item.city,
                status: item.status,
                totalOrders: item.totalOrders || 0,
                totalGrossAmount,
                totalProviderEarnings,
                totalCommissionAmount,
                totalRefundedAmount,
                effectiveCommissionRate,
            };
        });

        return {
            items,
            total,
            page,
            totalPages: Math.ceil(total / limit) || 1,
        };
    }
}
