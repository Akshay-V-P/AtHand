import mongoose from "mongoose";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { ProviderStatus } from "../../domain/enums/ProviderStatus";
import { OrderModel } from "../../../order/infrastructure/database/models/OrderModel";
import { PlatformCommissionLedgerModel } from "../../../payment/infrastructure/database/models/PlatformCommissionLedgerModel";
import { QuoteStatus } from "../../../quote/domain/enums/QuoteStatus";
import { QuoteModel } from "../../../quote/infrastructure/database/models/QuoteModel";
import { ServiceRequestStatus } from "../../../service-request/domain/enums/ServiceRequestStatus";
import ServiceRequestModel from "../../../service-request/infrastructure/database/models/ServiceRequestModel";
import { WalletType } from "../../../wallet/domain/entities/Wallet";
import { WalletModel } from "../../../wallet/infrastructure/database/models/WalletModel";
import ProviderModel from "../../infrastructure/database/models/ProviderModel";
import {
    DashboardActiveOrderItem,
    DashboardEarningsPoint,
    DashboardRange,
    DashboardRecentFeedbackItem,
    DashboardStatusSlice,
    DashboardUpcomingAppointment,
    ProviderDashboardDTO,
} from "../dtos/ProviderDashboardDTO";

export interface GetProviderDashboardInput {
    userId: string;
    range?: DashboardRange;
}

const ACTIVE_ORDER_STATUSES = new Set([
    "TRAVEL_FEE_PENDING",
    "ACCEPTED",
    "SCHEDULED",
    "DIAGNOSIS_IN_PROGRESS",
    "ESTIMATE_PENDING_APPROVAL",
    "DIAGNOSTIC_FEE_PENDING",
    "REPAIR_IN_PROGRESS",
    "WAITING_FOR_PAYMENT",
    "IN_PROGRESS",
    "AWAITING_CUSTOMER",
    "pending",
    "scheduled",
    "repair_in_progress",
    "estimate_pending_approval",
    "waiting_for_payment",
]);

const COMPLETED_STATUSES = new Set(["COMPLETED", "completed"]);
const CANCELLED_STATUSES = new Set([
    "CANCELLED",
    "cancelled",
    "CLOSED_WITHOUT_REPAIR",
    "closed_without_repair",
]);

const getOrderLifecycleInfo = (status: string): { label: string; progress: number } => {
    const upper = status.toUpperCase();
    switch (upper) {
        case "TRAVEL_FEE_PENDING":
            return { label: "Travel Fee Pending", progress: 10 };
        case "ACCEPTED":
        case "SCHEDULED":
        case "PENDING":
            return { label: "Scheduled", progress: 20 };
        case "DIAGNOSIS_IN_PROGRESS":
            return { label: "Diagnosing", progress: 40 };
        case "ESTIMATE_PENDING_APPROVAL":
        case "AWAITING_CUSTOMER":
            return { label: "Estimate Sent", progress: 55 };
        case "DIAGNOSTIC_FEE_PENDING":
            return { label: "Diagnostic Fee Due", progress: 70 };
        case "REPAIR_IN_PROGRESS":
        case "IN_PROGRESS":
            return { label: "Repairing", progress: 75 };
        case "WAITING_FOR_PAYMENT":
            return { label: "Payment Due", progress: 90 };
        case "COMPLETED":
            return { label: "Completed", progress: 100 };
        default:
            return { label: upper.replace(/_/g, " "), progress: 30 };
    }
};

const startOfDay = (date: Date): Date => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
};

export class GetProviderDashboardUseCase
    implements IUsecase<GetProviderDashboardInput, ProviderDashboardDTO>
{
    async execute(input: GetProviderDashboardInput): Promise<ProviderDashboardDTO> {
        const range: DashboardRange =
            input.range === "day" || input.range === "week" || input.range === "month"
                ? input.range
                : "week";

        if (!mongoose.Types.ObjectId.isValid(input.userId)) {
            throw new NotFoundError("Provider profile not found");
        }

        const userObjectId = new mongoose.Types.ObjectId(input.userId);
        const provider = await ProviderModel.findOne({ userId: userObjectId }).lean();
        if (!provider) {
            throw new NotFoundError("Provider profile not found");
        }
        if (provider.status !== ProviderStatus.ACTIVE) {
            throw new AppError("Provider account is not active", HttpStatus.FORBIDDEN);
        }

        const providerObjectId = provider._id;
        const targetProviderIds = [providerObjectId, userObjectId];

        const now = new Date();
        const todayStart = startOfDay(now);

        let currentWindowStart: Date;
        let previousWindowStart: Date;

        if (range === "day") {
            currentWindowStart = new Date(todayStart);
            currentWindowStart.setDate(currentWindowStart.getDate() - 6);
            previousWindowStart = new Date(currentWindowStart);
            previousWindowStart.setDate(previousWindowStart.getDate() - 7);
        } else if (range === "week") {
            currentWindowStart = new Date(todayStart);
            currentWindowStart.setDate(currentWindowStart.getDate() - 55);
            previousWindowStart = new Date(currentWindowStart);
            previousWindowStart.setDate(previousWindowStart.getDate() - 56);
        } else {
            currentWindowStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
            previousWindowStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
        }

        const providerCoords = provider.location?.coordinates?.coordinates;
        const hasCoords = Array.isArray(providerCoords) && providerCoords.length === 2;
        const radiusKm = provider.serviceRadius || 10;

        const nearbyQuery: any = hasCoords
            ? {
                  $or: [
                      {
                          categoryId: provider.serviceCategory,
                          status: ServiceRequestStatus.OPEN,
                          userId: { $ne: userObjectId },
                          $or: [{ providerId: { $exists: false } }, { providerId: null }],
                          "address.coordinates": {
                              $geoWithin: {
                                  $centerSphere: [
                                      [providerCoords[0], providerCoords[1]],
                                      radiusKm / 6378.1,
                                  ],
                              },
                          },
                      },
                      {
                          providerId: providerObjectId,
                          status: { $in: [ServiceRequestStatus.OPEN, ServiceRequestStatus.QUOTING] },
                          userId: { $ne: userObjectId },
                      },
                  ],
              }
            : {
                  providerId: providerObjectId,
                  status: { $in: [ServiceRequestStatus.OPEN, ServiceRequestStatus.QUOTING] },
                  userId: { $ne: userObjectId },
              };

        const [wallet, ledgerEntries, orders, quotes, candidateRequests] = await Promise.all([
            WalletModel.findOne({ userId: input.userId, type: WalletType.PROVIDER }).lean(),
            PlatformCommissionLedgerModel.find({
                $or: [{ providerId: providerObjectId }, { providerUserId: userObjectId }],
                createdAt: { $gte: previousWindowStart },
            })
                .select("providerEarnings grossAmount refundedAmount status createdAt")
                .lean(),
            OrderModel.find({ providerId: { $in: targetProviderIds } })
                .sort({ updatedAt: -1 })
                .populate("customerId", "name")
                .populate("requestId", "title")
                .lean(),
            QuoteModel.find({ providerId: { $in: targetProviderIds } })
                .select("requestId status")
                .lean(),
            ServiceRequestModel.find(nearbyQuery).select("_id").lean(),
        ]);

        // 1. Pending requests (excluding requests already quoted by this provider)
        const quotedRequestIds = new Set(
            quotes.map((q: any) => q.requestId?.toString()).filter(Boolean)
        );
        const pendingRequestsCount = candidateRequests.filter(
            (r: any) => !quotedRequestIds.has(r._id.toString())
        ).length;

        const totalQuotesCount = quotes.length;
        const acceptedQuotesCount = quotes.filter(
            (q: any) => q.status === QuoteStatus.ACCEPTED
        ).length;
        const quoteAcceptanceRate =
            totalQuotesCount > 0
                ? Math.round((acceptedQuotesCount / totalQuotesCount) * 1000) / 10
                : 0;

        // 2. Earnings series & period comparison
        const buckets: Array<{
            label: string;
            fullLabel: string;
            start: Date;
            end: Date;
            earnings: number;
            grossAmount: number;
            ordersCount: number;
        }> = [];

        if (range === "day") {
            const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
            for (let i = 0; i < 7; i += 1) {
                const start = new Date(currentWindowStart);
                start.setDate(start.getDate() + i);
                const end = new Date(start);
                end.setDate(end.getDate() + 1);
                buckets.push({
                    label: dayNames[start.getDay()],
                    fullLabel: start.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
                    start,
                    end,
                    earnings: 0,
                    grossAmount: 0,
                    ordersCount: 0,
                });
            }
        } else if (range === "week") {
            for (let i = 0; i < 8; i += 1) {
                const start = new Date(currentWindowStart);
                start.setDate(start.getDate() + i * 7);
                const end = new Date(start);
                end.setDate(end.getDate() + 7);
                const endDisplay = new Date(end);
                endDisplay.setDate(endDisplay.getDate() - 1);
                buckets.push({
                    label: `W${i + 1}`,
                    fullLabel: `${start.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                    })} - ${endDisplay.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                    })}`,
                    start,
                    end,
                    earnings: 0,
                    grossAmount: 0,
                    ordersCount: 0,
                });
            }
        } else {
            for (let i = 0; i < 6; i += 1) {
                const start = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
                const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
                buckets.push({
                    label: start.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
                    fullLabel: start.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
                    start,
                    end,
                    earnings: 0,
                    grossAmount: 0,
                    ordersCount: 0,
                });
            }
        }

        let periodEarnings = 0;
        let previousPeriodEarnings = 0;

        for (const entry of ledgerEntries as any[]) {
            const net = Math.max(0, Number(entry.providerEarnings || 0) - Number(entry.refundedAmount || 0));
            const gross = Number(entry.grossAmount || 0);
            const createdAt = new Date(entry.createdAt);

            if (createdAt >= currentWindowStart) {
                periodEarnings += net;
                const bucket = buckets.find((b) => createdAt >= b.start && createdAt < b.end);
                if (bucket) {
                    bucket.earnings = Math.round((bucket.earnings + net) * 100) / 100;
                    bucket.grossAmount = Math.round((bucket.grossAmount + gross) * 100) / 100;
                    bucket.ordersCount += 1;
                }
            } else if (createdAt >= previousWindowStart && createdAt < currentWindowStart) {
                previousPeriodEarnings += net;
            }
        }

        periodEarnings = Math.round(periodEarnings * 100) / 100;
        previousPeriodEarnings = Math.round(previousPeriodEarnings * 100) / 100;

        const earningsGrowthPercent =
            previousPeriodEarnings > 0
                ? Math.round(((periodEarnings - previousPeriodEarnings) / previousPeriodEarnings) * 1000) / 10
                : periodEarnings > 0
                ? 100
                : null;

        const earningsSeries: DashboardEarningsPoint[] = buckets.map((b) => ({
            label: b.label,
            fullLabel: b.fullLabel,
            earnings: b.earnings,
            grossAmount: b.grossAmount,
            ordersCount: b.ordersCount,
        }));

        // 3. Order counts, active repairs, upcoming appointments, reviews
        let activeOrdersCount = 0;
        let awaitingApprovalCount = 0;
        let awaitingPaymentCount = 0;
        let completedOrdersCount = 0;
        let cancelledOrdersCount = 0;

        let ratingSum = 0;
        let ratingCount = 0;

        const activeRepairs: DashboardActiveOrderItem[] = [];
        const upcomingList: Array<DashboardUpcomingAppointment & { sortMs: number }> = [];
        const feedbackList: Array<DashboardRecentFeedbackItem & { sortMs: number }> = [];
        let todayAppointmentsCount = 0;

        for (const ord of orders as any[]) {
            const statusStr = String(ord.status || "");
            const upperStatus = statusStr.toUpperCase();
            const customerName = ord.customerId?.name || "Customer";
            const title = ord.requestId?.title || `Repair Order #${ord.orderNumber || ""}`;

            if (COMPLETED_STATUSES.has(statusStr)) {
                completedOrdersCount += 1;
            } else if (CANCELLED_STATUSES.has(statusStr)) {
                cancelledOrdersCount += 1;
            } else if (ACTIVE_ORDER_STATUSES.has(statusStr)) {
                activeOrdersCount += 1;
                if (upperStatus === "ESTIMATE_PENDING_APPROVAL" || upperStatus === "AWAITING_CUSTOMER") {
                    awaitingApprovalCount += 1;
                }
                if (upperStatus === "WAITING_FOR_PAYMENT") {
                    awaitingPaymentCount += 1;
                }

                const lifecycle = getOrderLifecycleInfo(statusStr);
                activeRepairs.push({
                    id: ord._id.toString(),
                    orderNumber: ord.orderNumber || `REP-${ord._id.toString().slice(-4).toUpperCase()}`,
                    title,
                    customerName,
                    status: statusStr,
                    statusLabel: lifecycle.label,
                    progress: lifecycle.progress,
                    amount: Number(ord.finalAmount || ord.initialQuoteAmount || 0),
                    serviceMode: ord.serviceMode || "ONSITE",
                    updatedAt: new Date(ord.updatedAt || ord.createdAt).toISOString(),
                });

                if (ord.appointment?.scheduledDate) {
                    const schedDate = new Date(ord.appointment.scheduledDate);
                    if (!Number.isNaN(schedDate.getTime())) {
                        const schedDayStart = startOfDay(schedDate);
                        if (schedDayStart.getTime() === todayStart.getTime()) {
                            todayAppointmentsCount += 1;
                        }
                        upcomingList.push({
                            id: ord._id.toString(),
                            orderNumber: ord.orderNumber || "",
                            title,
                            customerName,
                            scheduledDate: schedDate.toISOString(),
                            timeSlot: ord.appointment.timeSlot || "Scheduled",
                            serviceMode: ord.serviceMode || "ONSITE",
                            status: statusStr,
                            sortMs: schedDate.getTime(),
                        });
                    }
                }
            }

            if (ord.review?.rating) {
                ratingSum += Number(ord.review.rating);
                ratingCount += 1;
                const reviewedAt = new Date(ord.review.reviewedAt || ord.updatedAt || ord.createdAt);
                feedbackList.push({
                    orderId: ord._id.toString(),
                    customerName,
                    rating: Number(ord.review.rating),
                    comment: ord.review.comment || "",
                    serviceTitle: title,
                    reviewedAt: reviewedAt.toISOString(),
                    hasReply: Boolean(ord.review.reply?.message),
                    sortMs: reviewedAt.getTime(),
                });
            }
        }

        const inWorkCount = Math.max(
            0,
            activeOrdersCount - awaitingApprovalCount - awaitingPaymentCount
        );
        const awaitingCount = awaitingApprovalCount + awaitingPaymentCount;

        const statusBreakdown: DashboardStatusSlice[] = [
            { key: "active", label: "In Progress", count: inWorkCount, color: "#4F46E5" },
            { key: "awaiting", label: "Awaiting Customer", count: awaitingCount, color: "#F59E0B" },
            { key: "completed", label: "Completed", count: completedOrdersCount, color: "#10B981" },
            { key: "cancelled", label: "Closed / Declined", count: cancelledOrdersCount, color: "#EF4444" },
        ];

        const upcomingAppointments = upcomingList
            .sort((a, b) => a.sortMs - b.sortMs)
            .slice(0, 4)
            .map(({ sortMs: _ignored, ...rest }) => rest);

        const recentFeedback = feedbackList
            .sort((a, b) => b.sortMs - a.sortMs)
            .slice(0, 3)
            .map(({ sortMs: _ignored, ...rest }) => rest);

        const averageRating =
            ratingCount > 0
                ? Math.round((ratingSum / ratingCount) * 10) / 10
                : Number(provider.totalReviews ? provider.averageRating || 0 : 0);

        return {
            range,
            provider: {
                id: provider._id.toString(),
                businessName: provider.businessName,
                contactPerson: provider.contactPerson,
                status: provider.status,
            },
            kpis: {
                periodEarnings,
                previousPeriodEarnings,
                earningsGrowthPercent,
                walletBalance: Number(wallet?.balance || 0),
                activeOrdersCount,
                awaitingApprovalCount,
                awaitingPaymentCount,
                completedOrdersCount,
                totalOrdersCount: orders.length,
                pendingRequestsCount,
                quoteAcceptanceRate,
                totalQuotesCount,
                averageRating,
                totalReviews: Math.max(ratingCount, Number(provider.totalReviews || 0)),
                todayAppointmentsCount,
            },
            earningsSeries,
            statusBreakdown,
            activeRepairs: activeRepairs.slice(0, 4),
            upcomingAppointments,
            recentFeedback,
        };
    }
}
