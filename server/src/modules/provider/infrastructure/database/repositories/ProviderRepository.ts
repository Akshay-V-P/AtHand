import { BaseRepository } from "../../../../../shared/infrastructure/database/BaseRepository";
import { IProviderUpdateData } from "../../../application/dtos/UpdateProviderDto";
import { Provider } from "../../../domain/entities/Provider";
import { IProviderRepository, NearbyPublicProviderQuery } from "../../../domain/repositories/IProviderRepository";
import { ProviderFilter } from "../../../domain/types/ProviderFilter";
import ProviderMapper from "../mappers/ProviderMapper";
import ProviderModel, { ProviderSchemaType } from "../models/ProviderModel";
import mongoose from "mongoose";

export class ProviderRepository extends BaseRepository<ProviderSchemaType> implements IProviderRepository {
    constructor() {
        super(ProviderModel)
    }

    async findByEmail(email: string): Promise<Provider | null> {
        const provider = await this.findDocumentByEmail(email)
        if (!provider) return null
        return ProviderMapper.toDomain(provider)
    }

    async findById(id: string): Promise<Provider | null> {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        const provider = await this.findDocumentById(id)
        if (!provider) return null
        return ProviderMapper.toDomain(provider)
    }

    async findPublicById(id: string): Promise<Provider | null> {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        const provider = await ProviderModel.findById(id).populate("serviceCategory", "name");
        if (!provider) return null;
        return ProviderMapper.toDomain(provider);
    }

    async findNearbyPublicProviders(options: NearbyPublicProviderQuery): Promise<Provider[]> {
        const limit = options.limit ?? 6;
        const baseMatch: any = {
            _id: { $ne: new mongoose.Types.ObjectId(options.excludeProviderId) },
            status: { $in: ["ACTIVE", "APPROVED"] }
        };

        if (options.coordinates && options.coordinates.length === 2) {
            const radiusKm = options.radiusKm ?? 30;
            const geoQuery: any = {
                ...baseMatch,
                "location.coordinates": {
                    $geoWithin: {
                        $centerSphere: [options.coordinates, radiusKm / 6378.1]
                    }
                }
            };
            if (options.categoryId && mongoose.Types.ObjectId.isValid(options.categoryId)) {
                geoQuery.serviceCategory = new mongoose.Types.ObjectId(options.categoryId);
            }

            const nearbySameCategory = await ProviderModel.find(geoQuery)
                .populate("serviceCategory", "name")
                .sort({ averageRating: -1, totalReviews: -1 })
                .limit(limit);

            if (nearbySameCategory.length >= limit) {
                return nearbySameCategory.map(ProviderMapper.toDomain);
            }

            const excludeIds = [
                new mongoose.Types.ObjectId(options.excludeProviderId),
                ...nearbySameCategory.map((p) => p._id)
            ];
            const fallbackNearbyQuery: any = {
                _id: { $nin: excludeIds },
                status: { $in: ["ACTIVE", "APPROVED"] },
                "location.coordinates": {
                    $geoWithin: {
                        $centerSphere: [options.coordinates, radiusKm / 6378.1]
                    }
                }
            };
            const fallbackNearby = await ProviderModel.find(fallbackNearbyQuery)
                .populate("serviceCategory", "name")
                .sort({ averageRating: -1, totalReviews: -1 })
                .limit(limit - nearbySameCategory.length);

            const combined = [...nearbySameCategory, ...fallbackNearby];
            if (combined.length > 0) {
                return combined.map(ProviderMapper.toDomain);
            }
        }

        const fallback = await ProviderModel.find(baseMatch)
            .populate("serviceCategory", "name")
            .sort({ averageRating: -1, totalReviews: -1 })
            .limit(limit);
        return fallback.map(ProviderMapper.toDomain);
    }

    async findByUserId(userId: string): Promise<Provider | null> {
        const provider = await ProviderModel.findOne({ userId: new mongoose.Types.ObjectId(userId) })
        if (!provider) return null

        return ProviderMapper.toDomain(provider)
    }

    async findMany(filter: ProviderFilter): Promise<Provider[]> {
        const query: any = {};

        const skip = (filter.page - 1) * filter.limit

        if (filter?.status) {
            query.status = filter.status;
        }

        if (filter?.categoryId) {
            query.serviceCategory = filter.categoryId
        }

        if (filter?.minRating) {
            query.averageRating = {
                $gte: filter.minRating
            }
        }

        if (filter?.search?.trim()) {
            query.$or = [
                { businessName: { $regex: filter.search.trim(), $options: "i" } },
                { email: { $regex: filter.search.trim(), $options: "i" } },
                { contactPerson: { $regex: filter.search.trim(), $options: "i" } }
            ];
        }

        if (filter?.location) {
            query["location.coordinates"] = {
                $near: {
                    $geometry: {
                        type: "Point",
                        coordinates: [filter.location.longitude, filter.location.latitude]
                    },
                    $maxDistance: filter.location.radiusKm * 1000
                }
            };
        }

        let sortObj: any = {};
        if (filter?.sort) {
            sortObj[filter.sort] = filter.sortOrder === 'desc' ? -1 : 1;
        } else if (!filter?.location) {
         
            sortObj = { createdAt: -1 };
        }

        const providers = await ProviderModel.find(query)
            .populate("serviceCategory")
            .sort(sortObj)
            .skip(skip)
            .limit(filter.limit);

        return providers.map(ProviderMapper.toDomain)
    }

    async findCount(filter?: ProviderFilter): Promise<number> {
        const query: any = {};
        if (filter) {
            if (filter.status) query.status = filter.status;
            if (filter.categoryId) query.serviceCategory = filter.categoryId;
            if (filter.minRating) query.averageRating = { $gte: filter.minRating };
            if (filter.search?.trim()) {
                query.$or = [
                    { businessName: { $regex: filter.search.trim(), $options: "i" } },
                    { email: { $regex: filter.search.trim(), $options: "i" } },
                    { contactPerson: { $regex: filter.search.trim(), $options: "i" } }
                ];
            }
            if (filter.location) {
                query["location.coordinates"] = {
                    $geoWithin: {
                        $centerSphere: [
                            [filter.location.longitude, filter.location.latitude],
                            filter.location.radiusKm / 6378.1
                        ]
                    }
                };
            }
        }

        const count = await ProviderModel.countDocuments(query);
        return count
    }

    async create(provider: Provider): Promise<Provider> {
        const providerMongoType = ProviderMapper.toMongoose(provider)
        const newProvider = await this.createDocument(providerMongoType)
        return ProviderMapper.toDomain(newProvider)
    }

    async update(id: string, updateData: IProviderUpdateData): Promise<Provider | null> {
        const updatedProvider = await this.updateDocument(id, updateData)
        if (!updatedProvider) return null
        return ProviderMapper.toDomain(updatedProvider)
    }

    async incrementProfileViews(providerId: string): Promise<void> {
        if (!mongoose.Types.ObjectId.isValid(providerId)) return;
        await ProviderModel.updateOne(
            { _id: new mongoose.Types.ObjectId(providerId) },
            { $inc: { profileViews: 1 } }
        );
    }
}