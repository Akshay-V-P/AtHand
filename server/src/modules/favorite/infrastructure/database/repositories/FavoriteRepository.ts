import mongoose from "mongoose";
import { Favorite, FavoriteProviderSummary } from "../../../domain/entities/Favorite";
import { IFavoriteRepository } from "../../../domain/repositories/IFavoriteRepository";
import { FavoriteModel } from "../models/FavoriteModel";
import { ProviderServiceStatus } from "../../../../provider-service/domain/enums/ProviderServiceStatus";
import { createDisplayUrl } from "../../../../../shared/infrastructure/services/s3.service";

const resolveMediaUrl = async (keyOrUrl?: string | null): Promise<string | null> => {
    if (!keyOrUrl) return null;
    if (
        keyOrUrl.startsWith("http://") ||
        keyOrUrl.startsWith("https://") ||
        keyOrUrl.startsWith("data:")
    ) {
        return keyOrUrl;
    }
    try {
        return await createDisplayUrl(keyOrUrl);
    } catch {
        return null;
    }
};

export class FavoriteRepository implements IFavoriteRepository {
    async exists(userId: string, providerId: string): Promise<boolean> {
        if (
            !mongoose.Types.ObjectId.isValid(userId) ||
            !mongoose.Types.ObjectId.isValid(providerId)
        ) {
            return false;
        }
        const doc = await FavoriteModel.exists({ userId, providerId });
        return Boolean(doc);
    }

    async add(userId: string, providerId: string): Promise<Favorite> {
        try {
            const doc = await FavoriteModel.create({ userId, providerId });
            return {
                id: doc._id.toString(),
                userId: doc.userId.toString(),
                providerId: doc.providerId.toString(),
                createdAt: doc.createdAt,
            };
        } catch (err: any) {
            if (err?.code === 11000) {
                const existing = await FavoriteModel.findOne({ userId, providerId }).lean();
                if (existing) {
                    return {
                        id: existing._id.toString(),
                        userId: existing.userId.toString(),
                        providerId: existing.providerId.toString(),
                        createdAt: existing.createdAt,
                    };
                }
            }
            throw err;
        }
    }

    async remove(userId: string, providerId: string): Promise<boolean> {
        const deleted = await FavoriteModel.findOneAndDelete({ userId, providerId }).exec();
        return Boolean(deleted);
    }

    async findProviderIdsByUserId(userId: string): Promise<string[]> {
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return [];
        }
        const docs = await FavoriteModel.find({ userId })
            .select("providerId")
            .sort({ createdAt: -1 })
            .lean();
        return docs.map((doc) => doc.providerId.toString());
    }

    async findFavoriteProvidersByUserId(userId: string): Promise<FavoriteProviderSummary[]> {
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return [];
        }

        const results = await FavoriteModel.aggregate([
            { $match: { userId: new mongoose.Types.ObjectId(userId) } },
            { $sort: { createdAt: -1 } },
            {
                $lookup: {
                    from: "providers",
                    localField: "providerId",
                    foreignField: "_id",
                    as: "providerDoc",
                },
            },
            {
                $unwind: {
                    path: "$providerDoc",
                    preserveNullAndEmptyArrays: false,
                },
            },
            {
                $lookup: {
                    from: "categories",
                    localField: "providerDoc.serviceCategory",
                    foreignField: "_id",
                    as: "categoryDoc",
                },
            },
            {
                $unwind: {
                    path: "$categoryDoc",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $lookup: {
                    from: "users",
                    localField: "providerDoc.userId",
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
                $lookup: {
                    from: "providerservices",
                    let: { pid: "$providerDoc._id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$providerId", "$$pid"] },
                                        { $eq: ["$status", ProviderServiceStatus.ACTIVE] },
                                        { $eq: ["$isAvailable", true] },
                                    ],
                                },
                            },
                        },
                    ],
                    as: "services",
                },
            },
            {
                $project: {
                    _id: 0,
                    favoriteId: { $toString: "$_id" },
                    id: { $toString: "$providerDoc._id" },
                    businessName: "$providerDoc.businessName",
                    contactPerson: "$providerDoc.contactPerson",
                    categoryName: { $ifNull: ["$categoryDoc.name", "Service Provider"] },
                    location: {
                        city: "$providerDoc.location.address.city",
                        district: "$providerDoc.location.address.district",
                        state: "$providerDoc.location.address.state",
                    },
                    averageRating: { $ifNull: ["$providerDoc.averageRating", 0] },
                    totalReviews: { $ifNull: ["$providerDoc.totalReviews", 0] },
                    completedJobs: { $ifNull: ["$providerDoc.completedJobs", 0] },
                    experience: { $ifNull: ["$providerDoc.experience", 0] },
                    status: "$providerDoc.status",
                    rawPhotoUrl: "$userDoc.profilePhotoUrl",
                    serviceNames: "$services.name",
                    startingPrice: { $min: "$services.startingPrice" },
                    createdAt: 1,
                },
            },
        ]).exec();

        return Promise.all(
            results.map(async (item: any) => ({
                id: item.id,
                favoriteId: item.favoriteId,
                businessName: item.businessName || "Service Provider",
                contactPerson: item.contactPerson,
                categoryName: item.categoryName || "Service Provider",
                location: item.location || {},
                averageRating: item.averageRating || 0,
                totalReviews: item.totalReviews || 0,
                completedJobs: item.completedJobs || 0,
                experience: item.experience || 0,
                status: item.status || "ACTIVE",
                profilePhotoUrl: await resolveMediaUrl(item.rawPhotoUrl),
                serviceNames: Array.isArray(item.serviceNames) ? item.serviceNames : [],
                startingPrice: typeof item.startingPrice === "number" ? item.startingPrice : null,
                favoritedAt: item.createdAt ? new Date(item.createdAt).toISOString() : new Date().toISOString(),
            }))
        );
    }
}
