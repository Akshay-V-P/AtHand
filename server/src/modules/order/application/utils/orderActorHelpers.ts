import mongoose from "mongoose";
import ProviderModel from "../../../provider/infrastructure/database/models/ProviderModel";
import { QuoteModel } from "../../../quote/infrastructure/database/models/QuoteModel";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import {
    OrderSyncEvent,
    RealtimeSyncAction,
    ServiceRequestSyncEvent,
} from "../../../../shared/events/EventPayloads";

/**
 * Extracts a string ObjectId from either a raw ID value or a populated Mongoose document.
 */
export function extractEntityId(value: unknown): string | undefined {
    if (!value) return undefined;
    if (typeof value === "string") return value;
    if (typeof value === "object" && "_id" in value && (value as any)._id) {
        return (value as any)._id.toString();
    }
    return typeof (value as any).toString === "function" ? (value as any).toString() : undefined;
}

/**
 * Resolves the provider's User account ID from a provider reference (populated doc, Provider._id, or User._id).
 */
export async function resolveProviderUserId(providerRef: unknown): Promise<string | undefined> {
    if (
        providerRef &&
        typeof providerRef === "object" &&
        "userId" in providerRef &&
        (providerRef as any).userId
    ) {
        return extractEntityId((providerRef as any).userId);
    }

    const providerId = extractEntityId(providerRef);
    if (!providerId) return undefined;

    if (mongoose.Types.ObjectId.isValid(providerId)) {
        const provider = await ProviderModel.findById(providerId).select("userId").lean();
        if (provider?.userId) {
            return provider.userId.toString();
        }
    }

    return providerId;
}

/**
 * Resolves unique User account IDs for multiple provider references.
 */
export async function resolveProviderUserIds(providerRefs: unknown[]): Promise<string[]> {
    const resolved = await Promise.all(providerRefs.map((ref) => resolveProviderUserId(ref)));
    return Array.from(new Set(resolved.filter((id): id is string => Boolean(id))));
}

/**
 * Resolves all relevant User IDs (customer + target/quoted/matching category providers) for a service request.
 */
export async function resolveServiceRequestAudienceUserIds(request: {
    id?: string;
    userId?: unknown;
    providerId?: unknown;
    categoryId?: unknown;
    status?: string;
}): Promise<string[]> {
    const userIds = new Set<string>();
    const customerUserId = extractEntityId(request.userId);
    if (customerUserId) {
        userIds.add(customerUserId);
    }

    if (request.providerId) {
        const directProviderUserId = await resolveProviderUserId(request.providerId);
        if (directProviderUserId) {
            userIds.add(directProviderUserId);
        }
    } else {
        const categoryId = extractEntityId(request.categoryId);
        if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
            const categoryProviders = await ProviderModel.find({
                serviceCategory: new mongoose.Types.ObjectId(categoryId),
                status: { $in: ["ACTIVE", "APPROVED"] },
            })
                .select("userId")
                .lean();

            for (const prov of categoryProviders) {
                if (prov.userId) {
                    const pid = prov.userId.toString();
                    if (pid !== customerUserId) {
                        userIds.add(pid);
                    }
                }
            }
        }
    }

    if (request.id && mongoose.Types.ObjectId.isValid(request.id)) {
        const quotes = await QuoteModel.find({ requestId: request.id })
            .select("providerId")
            .lean();
        const quotedUserIds = await resolveProviderUserIds(quotes.map((q) => q.providerId));
        for (const qUserId of quotedUserIds) {
            userIds.add(qUserId);
        }
    }

    return Array.from(userIds);
}

/**
 * Publishes an ORDER_SYNC (and optional SERVICE_REQUEST_SYNC) realtime event to both customer and provider.
 */
export async function publishOrderSync(
    eventBus: IEventBus | undefined,
    order: {
        id?: string;
        requestId?: unknown;
        customerId?: unknown;
        providerId?: unknown;
        status?: string;
    },
    action: RealtimeSyncAction = "UPDATED",
    alsoEmitRequestStatus?: string
): Promise<void> {
    if (!eventBus || !order.id) return;

    const customerUserId = extractEntityId(order.customerId);
    const providerUserId = await resolveProviderUserId(order.providerId);
    const requestId = extractEntityId(order.requestId);
    const userIds = [customerUserId, providerUserId].filter((id): id is string => Boolean(id));
    if (userIds.length === 0) return;

    eventBus.publish<OrderSyncEvent>(EVENT_TYPES.ORDER_SYNC, {
        userIds,
        action,
        orderId: order.id,
        requestId,
        status: order.status,
    });

    if (alsoEmitRequestStatus && requestId) {
        eventBus.publish<ServiceRequestSyncEvent>(EVENT_TYPES.SERVICE_REQUEST_SYNC, {
            userIds,
            action: "UPDATED",
            requestId,
            status: alsoEmitRequestStatus,
        });
    }
}
