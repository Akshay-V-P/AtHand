import mongoose from "mongoose";
import { PaginatedResult } from "../../../../../shared/application/dtos/PaginatedResultDTO";
import { createDisplayUrl } from "../../../../../shared/infrastructure/services/s3.service";
import { IOrder, IOrderReviewReply } from "../../../domain/entities/OrderEntity";
import { OrderStatus } from "../../../domain/enums/OrderStatus";
import { OrderModel } from "../models/OrderModel";
import ProviderModel from "../../../../provider/infrastructure/database/models/ProviderModel";

export type CustomerOrdersScope = "active" | "history";

export interface CustomerOrdersFilterOptions {
    status?: string;
    scope?: CustomerOrdersScope;
}

const TERMINAL_ORDER_STATUSES = [
    OrderStatus.COMPLETED,
    OrderStatus.CANCELLED,
    OrderStatus.CLOSED_WITHOUT_REPAIR,
    "completed",
    "cancelled",
    "closed_without_repair",
];

export type ProviderReviewFilter = "all" | "unreplied" | "five_star" | "low_rated";

export interface ProviderReviewItem {
    orderId: string;
    orderNumber: string;
    rating: number;
    comment: string;
    reviewedAt: string;
    customerName: string;
    customerPhotoUrl: string | null;
    serviceTitle: string;
    categoryId?: string;
    categoryName?: string;
    reply?: {
        message: string;
        repliedAt: string;
        updatedAt?: string;
    };
}

export interface ProviderReviewsResult {
    items: ProviderReviewItem[];
    totalItems: number;
    page: number;
    limit: number;
    totalPages: number;
    stats: {
        averageRating: number;
        totalReviews: number;
        unrepliedCount: number;
        repliedCount: number;
        responseRate: number;
        avgResponseTimeHours: number | null;
        ratingBreakdown: Array<{
            stars: number;
            count: number;
            percentage: number;
        }>;
    };
    categories: Array<{ id: string; name: string }>;
}

const resolveCustomerPhotoUrl = async (keyOrUrl?: string | null): Promise<string | null> => {
    if (!keyOrUrl) return null;
    if (keyOrUrl.startsWith("http://") || keyOrUrl.startsWith("https://") || keyOrUrl.startsWith("data:")) {
        return keyOrUrl;
    }
    try {
        return await createDisplayUrl(keyOrUrl);
    } catch {
        return null;
    }
};

export class OrderRepository {
    private async resolveTargetProviderIds(providerId: string): Promise<any[]> {
        const targetProviderIds: any[] = [];
        if (mongoose.isValidObjectId(providerId)) {
            targetProviderIds.push(new mongoose.Types.ObjectId(providerId));
            try {
                const providerDoc = await ProviderModel.findOne({
                    $or: [
                        { _id: new mongoose.Types.ObjectId(providerId) },
                        { userId: new mongoose.Types.ObjectId(providerId) }
                    ]
                }).exec();
                if (providerDoc) {
                    targetProviderIds.push(providerDoc._id);
                    if (providerDoc.userId) {
                        targetProviderIds.push(providerDoc.userId);
                    }
                }
            } catch {
                // Ignore lookup errors
            }
        } else {
            targetProviderIds.push(providerId);
        }
        return targetProviderIds;
    }

    private async resolveLegacyProviders(docs: any[], projection?: string): Promise<Map<string, any>> {
        const resolvedByDocId = new Map<string, any>();
        const missingUserIds = Array.from(
            new Set(
                docs
                    .filter((doc) => doc && !doc.providerId && doc.populated?.("providerId"))
                    .map((doc) => doc.populated("providerId").toString())
                    .filter((id) => mongoose.isValidObjectId(id))
            )
        );
        if (missingUserIds.length === 0) return resolvedByDocId;

        const query = ProviderModel.find({
            userId: { $in: missingUserIds.map((id) => new mongoose.Types.ObjectId(id)) },
        });
        if (projection) {
            query.select(projection);
        }
        const providers = await query.exec();
        const byUserId = new Map<string, any>();
        for (const provider of providers) {
            if (provider.userId) {
                byUserId.set(provider.userId.toString(), provider);
            }
        }

        for (const doc of docs) {
            if (doc && !doc.providerId && doc.populated?.("providerId")) {
                const rawId = doc.populated("providerId").toString();
                resolvedByDocId.set(doc._id.toString(), byUserId.get(rawId) ?? rawId);
            }
        }
        return resolvedByDocId;
    }

    private async mapOrderDoc(doc: any | null, projection?: string): Promise<IOrder | null> {
        if (!doc) return null;
        const legacyProviders = await this.resolveLegacyProviders([doc], projection);
        return this.mapToEntity(doc, legacyProviders.get(doc._id.toString()));
    }

    async create(orderData: Partial<IOrder>): Promise<IOrder> {
        const order = new OrderModel(orderData);
        const savedOrder = await order.save();
        return this.mapToEntity(savedOrder);
    }

    async findById(id: string): Promise<IOrder | null> {
        const order = await OrderModel.findById(id)
            .populate({ path: 'requestId', populate: { path: 'categoryId', select: 'name commissionPercentage' } })
            .populate('providerId')
            .populate('customerId')
            .exec();
        return this.mapOrderDoc(order);
    }

    async findByRequestId(requestId: string): Promise<IOrder | null> {
        const order = await OrderModel.findOne({ requestId })
            .populate({ path: 'requestId', populate: { path: 'categoryId', select: 'name commissionPercentage' } })
            .populate('providerId')
            .populate('customerId')
            .exec();
        return this.mapOrderDoc(order);
    }

    async findByCustomerId(
        customerId: string,
        page: number = 1,
        limit: number = 20,
        options: CustomerOrdersFilterOptions = {}
    ): Promise<{ data: IOrder[], total: number }> {
        const skip = (page - 1) * limit;
        const query: any = { customerId };

        const normalizedStatus = options.status?.trim().toUpperCase();
        if (normalizedStatus) {
            if (normalizedStatus === "CANCELLED") {
                query.status = {
                    $in: [
                        OrderStatus.CANCELLED,
                        OrderStatus.CLOSED_WITHOUT_REPAIR,
                        "cancelled",
                        "closed_without_repair",
                    ],
                };
            } else {
                query.status = {
                    $in: [normalizedStatus, normalizedStatus.toLowerCase()],
                };
            }
        } else if (options.scope === "history") {
            query.status = { $in: TERMINAL_ORDER_STATUSES };
        } else if (options.scope === "active") {
            query.status = { $nin: TERMINAL_ORDER_STATUSES };
        }

        const [orders, total] = await Promise.all([
            OrderModel.find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate({ path: 'requestId', populate: { path: 'categoryId', select: 'name' } })
                .populate('providerId', 'businessName location averageRating totalReviews')
                .exec(),
            OrderModel.countDocuments(query)
        ]);

        const legacyProviders = await this.resolveLegacyProviders(
            orders,
            'businessName location averageRating totalReviews'
        );

        return {
            data: orders.map(o => this.mapToEntity(o, legacyProviders.get(o._id.toString()))),
            total
        };
    }

    async findByProviderId(providerId: string, page: number = 1, limit: number = 20, status?: string): Promise<PaginatedResult<IOrder>> {
        const targetProviderIds = await this.resolveTargetProviderIds(providerId);

        const query: any = { providerId: { $in: targetProviderIds } };
        if (status) {
            query.status = status;
        }

        const skip = (page - 1) * limit;
        const [orders, total] = await Promise.all([
            OrderModel.find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('requestId')
                .populate('customerId')
                .populate('providerId')
                .exec(),
            OrderModel.countDocuments(query)
        ]);

        const legacyProviders = await this.resolveLegacyProviders(orders);

        return {
            items: orders.map(o => this.mapToEntity(o, legacyProviders.get(o._id.toString()))),
            totalItems: total,
            page,
            limit,
            totalPages: Math.ceil(total / limit) || 1
        };
    }

    async update(id: string, updates: Partial<IOrder>): Promise<IOrder | null> {
        const updated = await OrderModel.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true }
        )
            .populate({ path: 'requestId', populate: { path: 'categoryId', select: 'name commissionPercentage' } })
            .populate('providerId')
            .populate('customerId')
            .exec();

        return this.mapOrderDoc(updated);
    }

    async replyToReview(orderId: string, reply: IOrderReviewReply): Promise<IOrder | null> {
        const updated = await OrderModel.findByIdAndUpdate(
            orderId,
            { $set: { "review.reply": reply } },
            { new: true }
        )
            .populate({ path: 'requestId', populate: { path: 'categoryId', select: 'name commissionPercentage' } })
            .populate('providerId')
            .populate('customerId')
            .exec();

        return this.mapOrderDoc(updated);
    }

    async findProviderReviews(
        providerId: string,
        options: {
            page?: number;
            limit?: number;
            filter?: ProviderReviewFilter;
            categoryId?: string;
        } = {}
    ): Promise<ProviderReviewsResult> {
        const page = Math.max(1, Number(options.page) || 1);
        const limit = Math.max(1, Number(options.limit) || 10);
        const targetProviderIds = await this.resolveTargetProviderIds(providerId);

        const baseQuery: any = {
            providerId: { $in: targetProviderIds },
            "review.rating": { $exists: true, $ne: null },
        };

        const allReviewedOrders = await OrderModel.find(baseQuery)
            .sort({ "review.reviewedAt": -1, updatedAt: -1 })
            .populate("customerId", "name profilePhotoUrl")
            .populate({
                path: "requestId",
                select: "title categoryId",
                populate: { path: "categoryId", select: "name" },
            })
            .lean();

        const totalReviews = allReviewedOrders.length;
        const ratingCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        let ratingSum = 0;
        let repliedCount = 0;
        let responseDurationMsSum = 0;
        let responseDurationSamples = 0;
        const categoryMap = new Map<string, string>();

        for (const doc of allReviewedOrders as any[]) {
            const stars = Math.min(5, Math.max(1, Math.round(Number(doc.review?.rating || 0))));
            ratingCounts[stars] = (ratingCounts[stars] || 0) + 1;
            ratingSum += Number(doc.review?.rating || 0);

            if (doc.review?.reply?.message) {
                repliedCount += 1;
                const reviewedAtMs = doc.review?.reviewedAt
                    ? new Date(doc.review.reviewedAt).getTime()
                    : new Date(doc.updatedAt || doc.createdAt).getTime();
                const repliedAtMs = doc.review?.reply?.repliedAt
                    ? new Date(doc.review.reply.repliedAt).getTime()
                    : NaN;
                if (!Number.isNaN(reviewedAtMs) && !Number.isNaN(repliedAtMs) && repliedAtMs >= reviewedAtMs) {
                    responseDurationMsSum += repliedAtMs - reviewedAtMs;
                    responseDurationSamples += 1;
                }
            }

            const cat = doc.requestId?.categoryId;
            if (cat && typeof cat === "object" && cat._id) {
                categoryMap.set(cat._id.toString(), cat.name || "Service");
            }
        }

        const unrepliedCount = totalReviews - repliedCount;
        const averageRating = totalReviews > 0 ? Math.round((ratingSum / totalReviews) * 10) / 10 : 0;
        const responseRate = totalReviews > 0 ? Math.round((repliedCount / totalReviews) * 1000) / 10 : 0;
        const avgResponseTimeHours =
            responseDurationSamples > 0
                ? Math.round((responseDurationMsSum / responseDurationSamples / (1000 * 60 * 60)) * 10) / 10
                : null;

        const ratingBreakdown = [5, 4, 3, 2, 1].map((stars) => {
            const count = ratingCounts[stars] || 0;
            const percentage = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
            return { stars, count, percentage };
        });

        const filteredOrders = (allReviewedOrders as any[]).filter((doc) => {
            const rating = Number(doc.review?.rating || 0);
            const hasReply = Boolean(doc.review?.reply?.message);

            if (options.filter === "unreplied" && hasReply) return false;
            if (options.filter === "five_star" && rating < 5) return false;
            if (options.filter === "low_rated" && rating > 3) return false;

            if (options.categoryId && options.categoryId !== "all") {
                const catId = doc.requestId?.categoryId?._id?.toString() || doc.requestId?.categoryId?.toString();
                if (catId !== options.categoryId) return false;
            }

            return true;
        });

        const totalItems = filteredOrders.length;
        const totalPages = Math.ceil(totalItems / limit) || 1;
        const skip = (page - 1) * limit;
        const pageOrders = filteredOrders.slice(skip, skip + limit);

        const items: ProviderReviewItem[] = await Promise.all(
            pageOrders.map(async (doc: any) => {
                const customer = doc.customerId;
                const customerPhotoUrl = await resolveCustomerPhotoUrl(customer?.profilePhotoUrl);
                const categoryObj = doc.requestId?.categoryId;
                const categoryId =
                    categoryObj && typeof categoryObj === "object"
                        ? categoryObj._id?.toString()
                        : categoryObj?.toString();
                const categoryName =
                    categoryObj && typeof categoryObj === "object" ? categoryObj.name : undefined;

                return {
                    orderId: doc._id.toString(),
                    orderNumber: doc.orderNumber || `REP-${doc._id.toString().slice(-4).toUpperCase()}`,
                    rating: Number(doc.review?.rating || 0),
                    comment: doc.review?.comment || "",
                    reviewedAt: new Date(
                        doc.review?.reviewedAt || doc.updatedAt || doc.createdAt
                    ).toISOString(),
                    customerName: customer?.name || "Verified Customer",
                    customerPhotoUrl,
                    serviceTitle: doc.requestId?.title || `Order #${doc.orderNumber || ""}`,
                    categoryId,
                    categoryName,
                    ...(doc.review?.reply?.message
                        ? {
                              reply: {
                                  message: doc.review.reply.message,
                                  repliedAt: new Date(doc.review.reply.repliedAt).toISOString(),
                                  ...(doc.review.reply.updatedAt
                                      ? { updatedAt: new Date(doc.review.reply.updatedAt).toISOString() }
                                      : {}),
                              },
                          }
                        : {}),
                };
            })
        );

        return {
            items,
            totalItems,
            page,
            limit,
            totalPages,
            stats: {
                averageRating,
                totalReviews,
                unrepliedCount,
                repliedCount,
                responseRate,
                avgResponseTimeHours,
                ratingBreakdown,
            },
            categories: Array.from(categoryMap.entries()).map(([id, name]) => ({ id, name })),
        };
    }

    private mapToEntity(doc: any, providerOverride?: any): IOrder {
        const resolvedProvider = doc.providerId ?? providerOverride;
        return {
            id: doc._id.toString(),
            orderNumber: doc.orderNumber || `REP-${doc._id.toString().slice(-4).toUpperCase()}`,
            requestId: doc.requestId?._id ? doc.requestId : doc.requestId?.toString(),
            quoteId: doc.quoteId?._id ? doc.quoteId : doc.quoteId?.toString(),
            providerId: resolvedProvider?._id ? resolvedProvider : resolvedProvider?.toString(),
            customerId: doc.customerId?._id ? doc.customerId : doc.customerId?.toString(),
            serviceMode: doc.serviceMode,
            initialQuoteAmount: doc.initialQuoteAmount,
            finalAmount: doc.finalAmount,
            isAmountRevised: doc.isAmountRevised,
            revisionNotes: doc.revisionNotes,
            status: doc.status,
            workStage: doc.workStage,
            appointment: doc.appointment,
            diagnosis: doc.diagnosis,
            repairEstimate: doc.repairEstimate,
            completionDetails: doc.completionDetails,
            payment: doc.payment,
            charges: doc.charges,
            review: doc.review,
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt
        };
    }
}
