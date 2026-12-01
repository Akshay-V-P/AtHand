import mongoose from "mongoose";
import ProviderModel from "../../../../provider/infrastructure/database/models/ProviderModel";
import { OrderModel } from "../../../../order/infrastructure/database/models/OrderModel";
import { PlatformCommissionLedgerModel } from "../../../../payment/infrastructure/database/models/PlatformCommissionLedgerModel";
import ServiceRequestModel from "../../../../service-request/infrastructure/database/models/ServiceRequestModel";
import {
    ProviderCatalogAnalyticsDTO,
    ProviderServiceAnalyticsItem,
    ServicePerformanceTag,
} from "../../../application/dtos/ProviderServiceDTOs";
import { ProviderServiceStatus } from "../../../domain/enums/ProviderServiceStatus";
import ProviderServiceModel from "../models/ProviderServiceModel";

interface LeanPopulatedCategory {
    _id?: mongoose.Types.ObjectId;
    name?: string;
}

interface LeanProviderServiceDoc {
    _id: mongoose.Types.ObjectId;
    name: string;
    categoryId?: mongoose.Types.ObjectId | LeanPopulatedCategory;
    status: ProviderServiceStatus;
    isAvailable?: boolean;
    views?: number;
}

const resolvePerformanceTag = (
    status: ProviderServiceStatus,
    views: number,
    directRequestsCount: number
): ServicePerformanceTag => {
    if (status === ProviderServiceStatus.BLOCKED) return "BLOCKED";
    if (status === ProviderServiceStatus.INACTIVE) return "DRAFT";
    if (directRequestsCount > 0 || views >= 10) return "TOP PERFORMER";
    return "ACTIVE";
};

export const fetchProviderCatalogAnalytics = async (
    providerId: string
): Promise<ProviderCatalogAnalyticsDTO> => {
    if (!mongoose.Types.ObjectId.isValid(providerId)) {
        return {
            totalServices: 0,
            activeServices: 0,
            inactiveServices: 0,
            blockedServices: 0,
            profileViews: 0,
            totalServiceViews: 0,
            totalDirectRequests: 0,
            overallConversionRate: 0,
            services: [],
        };
    }

    const providerObjectId = new mongoose.Types.ObjectId(providerId);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [providerDoc, serviceDocs, requestCounts, mtdEarningsRows] = await Promise.all([
        ProviderModel.findById(providerObjectId).select("profileViews").lean(),
        ProviderServiceModel.find({ providerId: providerObjectId })
            .populate("categoryId", "name")
            .sort({ updatedAt: -1, createdAt: -1 })
            .lean<LeanProviderServiceDoc[]>(),
        ServiceRequestModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
            {
                $match: {
                    providerId: providerObjectId,
                    providerServiceId: { $ne: null },
                },
            },
            {
                $group: {
                    _id: "$providerServiceId",
                    count: { $sum: 1 },
                },
            },
        ]),
        PlatformCommissionLedgerModel.aggregate<{ _id: mongoose.Types.ObjectId; netEarnings: number }>([
            {
                $match: {
                    providerId: providerObjectId,
                    createdAt: { $gte: monthStart },
                },
            },
            {
                $lookup: {
                    from: OrderModel.collection.name,
                    localField: "orderId",
                    foreignField: "_id",
                    as: "order",
                },
            },
            { $unwind: "$order" },
            {
                $lookup: {
                    from: ServiceRequestModel.collection.name,
                    localField: "order.requestId",
                    foreignField: "_id",
                    as: "request",
                },
            },
            { $unwind: "$request" },
            {
                $match: {
                    "request.providerServiceId": { $ne: null },
                },
            },
            {
                $group: {
                    _id: "$request.providerServiceId",
                    netEarnings: {
                        $sum: {
                            $max: [
                                0,
                                {
                                    $subtract: [
                                        { $ifNull: ["$providerEarnings", 0] },
                                        { $ifNull: ["$refundedAmount", 0] },
                                    ],
                                },
                            ],
                        },
                    },
                },
            },
        ]),
    ]);

    const requestCountMap = new Map<string, number>();
    for (const row of requestCounts) {
        if (row._id) {
            requestCountMap.set(row._id.toString(), Number(row.count || 0));
        }
    }

    const mtdEarningsMap = new Map<string, number>();
    for (const row of mtdEarningsRows) {
        if (row._id) {
            mtdEarningsMap.set(
                row._id.toString(),
                Number(Number(row.netEarnings || 0).toFixed(2))
            );
        }
    }

    let activeServices = 0;
    let inactiveServices = 0;
    let blockedServices = 0;
    let totalServiceViews = 0;
    let totalDirectRequests = 0;

    const services: ProviderServiceAnalyticsItem[] = (serviceDocs || []).map((doc) => {
        const serviceId = doc._id.toString();
        const status = doc.status as ProviderServiceStatus;
        if (status === ProviderServiceStatus.ACTIVE) activeServices += 1;
        else if (status === ProviderServiceStatus.INACTIVE) inactiveServices += 1;
        else if (status === ProviderServiceStatus.BLOCKED) blockedServices += 1;

        const views = Number(doc.views ?? 0);
        const directRequestsCount = requestCountMap.get(serviceId) ?? 0;
        const mtdNetEarnings = mtdEarningsMap.get(serviceId) ?? 0;
        const conversionRate =
            views > 0
                ? Math.min(100, Number(((directRequestsCount / views) * 100).toFixed(1)))
                : 0;

        totalServiceViews += views;
        totalDirectRequests += directRequestsCount;

        const categoryName =
            doc.categoryId &&
            typeof doc.categoryId === "object" &&
            "name" in doc.categoryId &&
            typeof doc.categoryId.name === "string"
                ? doc.categoryId.name
                : "Uncategorized";

        return {
            serviceId,
            name: doc.name,
            categoryName,
            status,
            isAvailable: doc.isAvailable !== false,
            views,
            directRequestsCount,
            conversionRate,
            mtdNetEarnings,
            performanceTag: resolvePerformanceTag(status, views, directRequestsCount),
        };
    });

    const profileViews = Number((providerDoc as { profileViews?: number } | null)?.profileViews ?? 0);
    const conversionBase = profileViews > 0 ? profileViews : totalServiceViews;
    const overallConversionRate =
        conversionBase > 0
            ? Math.min(100, Number(((totalDirectRequests / conversionBase) * 100).toFixed(1)))
            : 0;

    return {
        totalServices: services.length,
        activeServices,
        inactiveServices,
        blockedServices,
        profileViews,
        totalServiceViews,
        totalDirectRequests,
        overallConversionRate,
        services,
    };
};
