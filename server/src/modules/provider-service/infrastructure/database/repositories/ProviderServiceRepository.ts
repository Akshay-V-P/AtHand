import { PaginatedResult } from "../../../../../shared/application/dtos/PaginatedResultDTO";
import { BaseRepository } from "../../../../../shared/infrastructure/database/BaseRepository";
import { ProviderService } from "../../../domain/entities/ProviderService";
import { ProviderServiceStatus } from "../../../domain/enums/ProviderServiceStatus";
import { IProviderServiceRepository } from "../../../domain/repositories/IProviderServiceRepository";
import { ProviderCatalogAnalyticsDTO } from "../../../application/dtos/ProviderServiceDTOs";
import { fetchProviderCatalogAnalytics } from "../queries/catalogAnalyticsQuery";
import { ProviderServiceMapper } from "../../mappers/ProviderServiceMapper";
import ProviderServiceModel, { ProviderServiceSchemaType } from "../models/ProviderServiceModel";
import ProviderModel from "../../../../../modules/provider/infrastructure/database/models/ProviderModel";
import mongoose from "mongoose";
import {
    NearbyServicesFilter,
    PopularServiceDto,
    PopularServicesFilter,
    ProviderServiceStats,
} from "../../../application/dtos/ProviderServiceDTOs";
import { NearbyProviderDto } from "../../../application/dtos/NearbyServiceDto";

export class ProviderServiceRepository extends BaseRepository<ProviderServiceSchemaType> implements IProviderServiceRepository {
    async incrementServiceViews(serviceIds: string[]): Promise<void> {
        const validIds = serviceIds
            .filter((id) => mongoose.Types.ObjectId.isValid(id))
            .map((id) => new mongoose.Types.ObjectId(id));

        if (validIds.length === 0) return;

        await this.model.updateMany(
            { _id: { $in: validIds } },
            { $inc: { views: 1 } }
        );
    }

    async getCatalogAnalytics(providerId: string): Promise<ProviderCatalogAnalyticsDTO> {
        return fetchProviderCatalogAnalytics(providerId);
    }

    constructor() {
        super(ProviderServiceModel);
    }

    async create(service: ProviderService): Promise<ProviderService> {
        const document = await this.createDocument({
            providerId: service.providerId as any,
            categoryId: service.categoryId as any,
            name: service.name,
            description: service.description,
            media: service.media,
            onSite: service.onSite,
            acceptUrgent: service.acceptUrgent,
            instantBooking: service.instantBooking,
            serviceRadius: service.serviceRadius,
            startingPrice: service.startingPrice,
            pricingType: service.pricingType,
            isAvailable: service.isAvailable,
            status: service.status
        });
        return ProviderServiceMapper.toDomain(document);
    }

    async findById(id: string): Promise<ProviderService | null> {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        const document = await this.model.findById(id).populate("categoryId", "name");
        if (!document) return null;
        return ProviderServiceMapper.toDomain(document);
    }

    async findByProviderId(providerId: string, page: number, limit: number): Promise<PaginatedResult<ProviderService>> {
        if (!mongoose.Types.ObjectId.isValid(providerId)) {
            return { items: [], totalItems: 0, page, limit, totalPages: 0 };
        }
        const skip = (page - 1) * limit;
        const [documents, totalItems] = await Promise.all([
            this.model.find({ providerId }).populate("categoryId", "name").skip(skip).limit(limit).sort({ createdAt: -1 }),
            this.model.countDocuments({ providerId })
        ]);

        return {
            items: documents.map(doc => ProviderServiceMapper.toDomain(doc)),
            totalItems,
            page,
            limit,
            totalPages: Math.ceil(totalItems / limit)
        };
    }

    async findAll(options: any): Promise<PaginatedResult<ProviderService>> {
        const { page = 1, limit = 10, search, categoryId, providerId, status } = options;
        const skip = (page - 1) * limit;

        const filter: any = {};
        if (status) filter.status = status;
        if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
            filter.categoryId = new mongoose.Types.ObjectId(categoryId);
        }
        if (providerId && mongoose.Types.ObjectId.isValid(providerId)) {
            filter.providerId = new mongoose.Types.ObjectId(providerId);
        }
        if (search && search.trim()) {
            const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { name: { $regex: escapedSearch, $options: "i" } },
                { description: { $regex: escapedSearch, $options: "i" } }
            ];
        }

        const [documents, totalItems] = await Promise.all([
            this.model.find(filter).populate("categoryId", "name").skip(skip).limit(limit).sort({ createdAt: -1 }),
            this.model.countDocuments(filter)
        ]);

        return {
            items: documents.map(doc => ProviderServiceMapper.toDomain(doc)),
            totalItems,
            page,
            limit,
            totalPages: Math.ceil(totalItems / limit)
        };
    }

    async update(service: ProviderService): Promise<ProviderService | null> {
        if (!service.id) throw new Error("Service ID is required");

        const document = await this.model.findByIdAndUpdate(
            service.id,
            {
                categoryId: service.categoryId as any,
                name: service.name,
                description: service.description,
                media: service.media,
                onSite: service.onSite,
                acceptUrgent: service.acceptUrgent,
                instantBooking: service.instantBooking,
                serviceRadius: service.serviceRadius,
                startingPrice: service.startingPrice,
                pricingType: service.pricingType,
                isAvailable: service.isAvailable,
                status: service.status
            },
            { new: true }
        ).populate("categoryId", "name");

        if (!document) return null;
        return ProviderServiceMapper.toDomain(document);
    }

    async updateStatus(id: string, status: ProviderServiceStatus, blockReason?: string | null): Promise<ProviderService | null> {
        const updatePayload: Record<string, any> = {
            status,
            blockReason: status === ProviderServiceStatus.BLOCKED ? (blockReason ?? null) : null
        };
        const document = await this.model
            .findByIdAndUpdate(id, updatePayload, { new: true })
            .populate("categoryId", "name");
        if (!document) return null;
        return ProviderServiceMapper.toDomain(document);
    }

    async getStatsByProviderId(providerId: string): Promise<ProviderServiceStats> {
        if (!mongoose.Types.ObjectId.isValid(providerId)) {
            return {
                totalServices: 0,
                activeServices: 0,
                inactiveServices: 0,
                blockedServices: 0,
                averagePrice: 0,
                maxServiceRadius: 0,
                onSiteCount: 0,
                instantBookingCount: 0,
            };
        }

        const [result] = await this.model.aggregate([
            { $match: { providerId: new mongoose.Types.ObjectId(providerId) } },
            {
                $group: {
                    _id: null,
                    totalServices: { $sum: 1 },
                    activeServices: {
                        $sum: { $cond: [{ $eq: ["$status", ProviderServiceStatus.ACTIVE] }, 1, 0] }
                    },
                    inactiveServices: {
                        $sum: { $cond: [{ $eq: ["$status", ProviderServiceStatus.INACTIVE] }, 1, 0] }
                    },
                    blockedServices: {
                        $sum: { $cond: [{ $eq: ["$status", ProviderServiceStatus.BLOCKED] }, 1, 0] }
                    },
                    averagePrice: { $avg: "$startingPrice" },
                    maxServiceRadius: { $max: "$serviceRadius" },
                    onSiteCount: { $sum: { $cond: ["$onSite", 1, 0] } },
                    instantBookingCount: { $sum: { $cond: ["$instantBooking", 1, 0] } }
                }
            }
        ]);

        if (!result) {
            return {
                totalServices: 0,
                activeServices: 0,
                inactiveServices: 0,
                blockedServices: 0,
                averagePrice: 0,
                maxServiceRadius: 0,
                onSiteCount: 0,
                instantBookingCount: 0,
            };
        }

        return {
            totalServices: result.totalServices || 0,
            activeServices: result.activeServices || 0,
            inactiveServices: result.inactiveServices || 0,
            blockedServices: result.blockedServices || 0,
            averagePrice: Number((result.averagePrice || 0).toFixed(2)),
            maxServiceRadius: result.maxServiceRadius || 0,
            onSiteCount: result.onSiteCount || 0,
            instantBookingCount: result.instantBookingCount || 0,
        };
    }

    async countServiceByCategoryId(categoryId: string): Promise<number> {
        return this.model.countDocuments({ categoryId })
    }

    async findNearbyServices(filter: NearbyServicesFilter): Promise<PaginatedResult<NearbyProviderDto>> {
        if (filter.categoryId && !mongoose.Types.ObjectId.isValid(filter.categoryId)) {
            return {
                items: [],
                totalItems: 0,
                page: filter.page,
                limit: filter.limit,
                totalPages: 0,
            };
        }

        const skip = (filter.page - 1) * filter.limit;
        const pipeline: any[] = [];

        const hasGeoNear =
            filter.lat != null &&
            filter.lng != null &&
            !Number.isNaN(filter.lat) &&
            !Number.isNaN(filter.lng);

        if (hasGeoNear) {
            pipeline.push({
                $geoNear: {
                    near: { type: "Point", coordinates: [filter.lng, filter.lat] },
                    distanceField: "distance",
                    maxDistance: (filter.radiusKm || 15) * 1000,
                    spherical: true,
                    query: { status: "ACTIVE" }
                }
            });
        }

        const providerMatch: any = {};
        if (!hasGeoNear) {
            providerMatch.status = "ACTIVE";
        }
        if (filter.minRating) providerMatch.averageRating = { $gte: filter.minRating };
        if (filter.categoryId) providerMatch.serviceCategory = new mongoose.Types.ObjectId(filter.categoryId);

        if (Object.keys(providerMatch).length > 0) {
            pipeline.push({ $match: providerMatch });
        }

        const serviceMatchConditions: any[] = [
            { $eq: ["$providerId", "$$pid"] },
            { $eq: ["$status", ProviderServiceStatus.ACTIVE] },
            { $eq: ["$isAvailable", true] },
        ];

        const normalizedUrgency = filter.urgency?.trim().toLowerCase();
        if (normalizedUrgency === "emergency") {
            serviceMatchConditions.push({ $eq: ["$acceptUrgent", true] });
        } else if (normalizedUrgency === "within 24h" || normalizedUrgency === "within_24h") {
            serviceMatchConditions.push({
                $or: [
                    { $eq: ["$acceptUrgent", true] },
                    { $eq: ["$instantBooking", true] },
                ],
            });
        }

        pipeline.push({
            $lookup: {
                from: "providerservices",
                let: { pid: "$_id" },
                pipeline: [
                    {
                        $match: {
                            $expr: { $and: serviceMatchConditions }
                        }
                    }
                ],
                as: "services"
            }
        });

        const searchMatch: any = {};
        if (filter.search && filter.search.trim()) {
            const escapedSearch = filter.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            searchMatch["$or"] = [
                { "services.name": { $regex: escapedSearch, $options: "i" } },
                { businessName: { $regex: escapedSearch, $options: "i" } }
            ];
        }

        searchMatch["services.0"] = { $exists: true };

        pipeline.push({ $match: searchMatch });

        pipeline.push({
            $addFields: {
                startingPrice: { $min: "$services.startingPrice" }
            }
        });

        const sortStage: any = {};
        if (filter.sortField === "averageRating") {
            sortStage.averageRating = filter.sortOrder === "asc" ? 1 : -1;
        } else if (filter.sortField === "startingPrice") {
            sortStage.startingPrice = filter.sortOrder === "desc" ? -1 : 1;
        } else if (!hasGeoNear) {
            sortStage.createdAt = -1;
        }

        if (Object.keys(sortStage).length > 0) {
            pipeline.push({ $sort: sortStage });
        }

        const countPipeline = [...pipeline];
        countPipeline.push({ $count: "totalItems" });

        pipeline.push({ $skip: skip });
        pipeline.push({ $limit: filter.limit });

        pipeline.push({
            $project: {
                id: "$_id",
                providerName: "$businessName",
                providerRating: "$averageRating",
                providerTotalReviews: "$totalReviews",
                providerLocation: "$location.address.city",
                ...(hasGeoNear
                    ? { distanceKm: { $round: [{ $divide: ["$distance", 1000] }, 1] } }
                    : {}),
                serviceNames: "$services.name",
                startingPrice: 1
            }
        });

        const [data, countResult] = await Promise.all([
            ProviderModel.aggregate(pipeline),
            ProviderModel.aggregate(countPipeline)
        ]);

        const totalItems = countResult.length > 0 ? countResult[0].totalItems : 0;

        return {
            items: data.map(doc => ({
                ...doc,
                id: doc.id.toString(),
            })),
            totalItems,
            page: filter.page,
            limit: filter.limit,
            totalPages: Math.ceil(totalItems / filter.limit)
        };
    }

    async findPopularServices(filter: PopularServicesFilter): Promise<PopularServiceDto[]> {
        if (filter.categoryId && !mongoose.Types.ObjectId.isValid(filter.categoryId)) {
            return [];
        }

        const limit = Math.max(1, Math.min(20, filter.limit || 8));
        const pipeline: any[] = [];
        const hasGeoNear =
            filter.lat != null &&
            filter.lng != null &&
            !Number.isNaN(filter.lat) &&
            !Number.isNaN(filter.lng);

        if (hasGeoNear) {
            const geoNearStage: Record<string, any> = {
                near: { type: "Point", coordinates: [filter.lng, filter.lat] },
                distanceField: "distance",
                spherical: true,
                query: { status: "ACTIVE" },
            };
            if (filter.radiusKm && filter.radiusKm > 0) {
                geoNearStage.maxDistance = filter.radiusKm * 1000;
            }
            pipeline.push({ $geoNear: geoNearStage });
        } else {
            pipeline.push({ $match: { status: "ACTIVE" } });
        }

        const serviceExprAnd: any[] = [
            { $eq: ["$providerId", "$$pid"] },
            { $eq: ["$status", ProviderServiceStatus.ACTIVE] },
            { $eq: ["$isAvailable", true] },
        ];
        if (filter.categoryId) {
            serviceExprAnd.push({
                $eq: ["$categoryId", new mongoose.Types.ObjectId(filter.categoryId)],
            });
        }

        pipeline.push(
            {
                $lookup: {
                    from: "providerservices",
                    let: { pid: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: { $and: serviceExprAnd },
                            },
                        },
                    ],
                    as: "services",
                },
            },
            { $unwind: "$services" },
            {
                $lookup: {
                    from: "categories",
                    localField: "services.categoryId",
                    foreignField: "_id",
                    as: "categoryDoc",
                },
            },
            {
                $unwind: {
                    path: "$categoryDoc",
                    preserveNullAndEmptyArrays: false,
                },
            },
            {
                $match: {
                    "categoryDoc.status": "ACTIVE",
                },
            }
        );

        const sortStage: Record<string, 1 | -1> = {
            completedJobs: -1,
            averageRating: -1,
            totalReviews: -1,
        };
        if (hasGeoNear) {
            sortStage.distance = 1;
        }
        sortStage["services.createdAt"] = -1;

        pipeline.push(
            { $sort: sortStage },
            { $limit: limit },
            {
                $project: {
                    _id: 0,
                    id: { $toString: "$services._id" },
                    name: "$services.name",
                    description: { $ifNull: ["$services.description", ""] },
                    media: { $ifNull: ["$services.media", []] },
                    startingPrice: "$services.startingPrice",
                    pricingType: "$services.pricingType",
                    categoryId: { $toString: "$services.categoryId" },
                    categoryName: "$categoryDoc.name",
                    providerId: { $toString: "$_id" },
                    providerName: "$businessName",
                    providerRating: { $ifNull: ["$averageRating", 0] },
                    providerTotalReviews: { $ifNull: ["$totalReviews", 0] },
                    providerCompletedJobs: { $ifNull: ["$completedJobs", 0] },
                    providerLocation: {
                        $ifNull: [
                            "$location.address.city",
                            { $ifNull: ["$location.address.district", "Local Area"] },
                        ],
                    },
                    ...(hasGeoNear
                        ? { distanceKm: { $round: [{ $divide: ["$distance", 1000] }, 1] } }
                        : {}),
                },
            }
        );

        return await ProviderModel.aggregate(pipeline).exec();
    }
}
