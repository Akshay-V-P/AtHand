import mongoose from "mongoose";
import { OrderModel } from "../../../../order/infrastructure/database/models/OrderModel";
import { OrderStatus } from "../../../../order/domain/enums/OrderStatus";
import { PlatformCommissionLedgerModel } from "../../../../payment/infrastructure/database/models/PlatformCommissionLedgerModel";
import { QuoteModel } from "../../../../quote/infrastructure/database/models/QuoteModel";
import ServiceRequestModel from "../../../../service-request/infrastructure/database/models/ServiceRequestModel";
import type {
    ProviderMetricsPeriod,
    ProviderMetricsTrendPoint,
    ProviderPerformanceMetricsResponseDTO,
    ProviderRatingBreakdownItem,
} from "../../../application/dtos/ProviderPerformanceMetricsDTO";

export interface LedgerMetricsInput {
    grossAmount?: number;
    commissionAmount?: number;
    providerEarnings?: number;
    refundedAmount?: number;
    status?: string;
    createdAt?: Date | string;
}

export interface OrderMetricsInput {
    status: string;
    createdAt?: Date | string;
    completionDetails?: {
        completedAt?: Date | string;
    };
    review?: {
        rating?: number;
        reviewedAt?: Date | string;
    };
}

export interface QuoteResponseMetricsInput {
    quoteCreatedAt?: Date | string;
    requestCreatedAt?: Date | string;
}

export interface ProviderMetricsSourceData {
    providerId: string;
    providerUserId: string;
    businessName: string;
    providerAverageRating: number;
    providerTotalReviews: number;
    configuredResponseBaseline: string;
    ledgerEntries: LedgerMetricsInput[];
    orders: OrderMetricsInput[];
    allReviewedOrders: Array<{ rating: number }>;
    quoteResponses: QuoteResponseMetricsInput[];
}

const round2 = (value: number): number =>
    Math.round((value + Number.EPSILON) * 100) / 100;

const round1 = (value: number): number =>
    Math.round((value + Number.EPSILON) * 10) / 10;

const CANCELLED_STATUSES = new Set<string>([
    OrderStatus.CANCELLED,
    OrderStatus.CLOSED_WITHOUT_REPAIR,
]);

export function resolvePeriodRange(
    period: ProviderMetricsPeriod,
    referenceDate: Date = new Date()
): {
    startDate: Date;
    endDate: Date;
    prevStartDate: Date;
    prevEndDate: Date;
} {
    const endDate = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate(),
        23,
        59,
        59,
        999
    );

    const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
    const startDate = new Date(
        endDate.getFullYear(),
        endDate.getMonth(),
        endDate.getDate() - (days - 1),
        0,
        0,
        0,
        0
    );

    const spanMs = endDate.getTime() - startDate.getTime() + 1;
    const prevEndDate = new Date(startDate.getTime() - 1);
    const prevStartDate = new Date(prevEndDate.getTime() - spanMs + 1);

    return { startDate, endDate, prevStartDate, prevEndDate };
}

export function computeNetProviderEarnings(entry: LedgerMetricsInput): {
    netEarnings: number;
    gross: number;
    commission: number;
    refunded: number;
} {
    const gross = Number(entry.grossAmount || 0);
    const commission = Number(entry.commissionAmount || 0);
    const rawEarnings = Number(entry.providerEarnings || 0);
    const refunded = Number(entry.refundedAmount || 0);

    if (entry.status === "REFUNDED") {
        return {
            netEarnings: 0,
            gross: round2(gross),
            commission: 0,
            refunded: round2(refunded || gross),
        };
    }

    if (refunded > 0 && gross > 0) {
        const retainedRatio = Math.max(0, 1 - refunded / gross);
        return {
            netEarnings: round2(rawEarnings * retainedRatio),
            gross: round2(gross),
            commission: round2(commission * retainedRatio),
            refunded: round2(refunded),
        };
    }

    return {
        netEarnings: round2(rawEarnings),
        gross: round2(gross),
        commission: round2(commission),
        refunded: round2(refunded),
    };
}

export function computePercentTrend(
    current: number,
    previous: number
): number | null {
    if (previous > 0) {
        return round1(((current - previous) / previous) * 100);
    }
    if (current > 0) return 100;
    return null;
}

interface InternalBucket {
    startMs: number;
    endMs: number;
    label: string;
    fullLabel: string;
    earnings: number;
    grossVolume: number;
    completedOrders: number;
    totalOrders: number;
}

export function createTrendBuckets(
    period: ProviderMetricsPeriod,
    startDate: Date,
    endDate: Date
): InternalBucket[] {
    const weekdayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short" });
    const shortDateFmt = new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
    });
    const fullDateFmt = new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    const buckets: InternalBucket[] = [];

    if (period === "7d") {
        for (let i = 0; i < 7; i += 1) {
            const dayStart = new Date(
                startDate.getFullYear(),
                startDate.getMonth(),
                startDate.getDate() + i,
                0,
                0,
                0,
                0
            );
            const dayEnd = new Date(
                dayStart.getFullYear(),
                dayStart.getMonth(),
                dayStart.getDate(),
                23,
                59,
                59,
                999
            );
            buckets.push({
                startMs: dayStart.getTime(),
                endMs: dayEnd.getTime(),
                label: weekdayFmt.format(dayStart).toUpperCase(),
                fullLabel: fullDateFmt.format(dayStart),
                earnings: 0,
                grossVolume: 0,
                completedOrders: 0,
                totalOrders: 0,
            });
        }
        return buckets;
    }

    const totalDays = period === "30d" ? 30 : 90;
    const stepDays = period === "30d" ? 3 : 7;
    let cursorOffset = 0;

    while (cursorOffset < totalDays) {
        const bStart = new Date(
            startDate.getFullYear(),
            startDate.getMonth(),
            startDate.getDate() + cursorOffset,
            0,
            0,
            0,
            0
        );
        const endOffset = Math.min(totalDays - 1, cursorOffset + stepDays - 1);
        const bEnd = new Date(
            startDate.getFullYear(),
            startDate.getMonth(),
            startDate.getDate() + endOffset,
            23,
            59,
            59,
            999
        );
        const clampedEndMs = Math.min(bEnd.getTime(), endDate.getTime());
        buckets.push({
            startMs: bStart.getTime(),
            endMs: clampedEndMs,
            label: shortDateFmt.format(bStart),
            fullLabel: `${shortDateFmt.format(bStart)} – ${shortDateFmt.format(new Date(clampedEndMs))}`,
            earnings: 0,
            grossVolume: 0,
            completedOrders: 0,
            totalOrders: 0,
        });
        cursorOffset += stepDays;
    }

    return buckets;
}

export function aggregateProviderMetricsFromRecords(
    source: ProviderMetricsSourceData,
    period: ProviderMetricsPeriod,
    referenceDate: Date = new Date()
): ProviderPerformanceMetricsResponseDTO {
    const { startDate, endDate, prevStartDate, prevEndDate } =
        resolvePeriodRange(period, referenceDate);

    const startMs = startDate.getTime();
    const endMs = endDate.getTime();
    const prevStartMs = prevStartDate.getTime();
    const prevEndMs = prevEndDate.getTime();

    const buckets = createTrendBuckets(period, startDate, endDate);

    // 1. Earnings & Financial Totals
    let totalEarnings = 0;
    let grossVolume = 0;
    let commissionPaid = 0;
    let refundedAmount = 0;
    let previousPeriodEarnings = 0;

    for (const entry of source.ledgerEntries) {
        if (!entry.createdAt) continue;
        const ts = new Date(entry.createdAt).getTime();
        if (Number.isNaN(ts)) continue;

        const computed = computeNetProviderEarnings(entry);
        if (ts >= startMs && ts <= endMs) {
            totalEarnings = round2(totalEarnings + computed.netEarnings);
            grossVolume = round2(grossVolume + computed.gross);
            commissionPaid = round2(commissionPaid + computed.commission);
            refundedAmount = round2(refundedAmount + computed.refunded);

            const bucket = buckets.find((b) => ts >= b.startMs && ts <= b.endMs);
            if (bucket) {
                bucket.earnings = round2(bucket.earnings + computed.netEarnings);
                bucket.grossVolume = round2(bucket.grossVolume + computed.gross);
            }
        } else if (ts >= prevStartMs && ts <= prevEndMs) {
            previousPeriodEarnings = round2(
                previousPeriodEarnings + computed.netEarnings
            );
        }
    }

    const earningsTrendPercent = computePercentTrend(
        totalEarnings,
        previousPeriodEarnings
    );

    // 2. Orders, Completion Rate & Period Reviews
    let totalOrders = 0;
    let completedOrders = 0;
    let cancelledOrders = 0;
    let activeOrders = 0;

    let prevCompletedOrders = 0;
    let prevCancelledOrders = 0;

    let periodRatingSum = 0;
    let periodReviewCount = 0;

    for (const order of source.orders) {
        const createdMs = order.createdAt
            ? new Date(order.createdAt).getTime()
            : NaN;
        const status = String(order.status || "").toUpperCase();

        if (!Number.isNaN(createdMs) && createdMs >= startMs && createdMs <= endMs) {
            totalOrders += 1;
            if (status === OrderStatus.COMPLETED) {
                completedOrders += 1;
            } else if (CANCELLED_STATUSES.has(status)) {
                cancelledOrders += 1;
            } else {
                activeOrders += 1;
            }

            const createdBucket = buckets.find(
                (b) => createdMs >= b.startMs && createdMs <= b.endMs
            );
            if (createdBucket) {
                createdBucket.totalOrders += 1;
            }
        } else if (
            !Number.isNaN(createdMs) &&
            createdMs >= prevStartMs &&
            createdMs <= prevEndMs
        ) {
            if (status === OrderStatus.COMPLETED) {
                prevCompletedOrders += 1;
            } else if (CANCELLED_STATUSES.has(status)) {
                prevCancelledOrders += 1;
            }
        }

        // Attribute completed orders to completion bucket for the chart
        if (status === OrderStatus.COMPLETED) {
            const completionMs = order.completionDetails?.completedAt
                ? new Date(order.completionDetails.completedAt).getTime()
                : createdMs;
            if (
                !Number.isNaN(completionMs) &&
                completionMs >= startMs &&
                completionMs <= endMs
            ) {
                const compBucket = buckets.find(
                    (b) => completionMs >= b.startMs && completionMs <= b.endMs
                );
                if (compBucket) {
                    compBucket.completedOrders += 1;
                }
            }
        }

        if (order.review?.rating) {
            const reviewedMs = order.review.reviewedAt
                ? new Date(order.review.reviewedAt).getTime()
                : createdMs;
            if (
                !Number.isNaN(reviewedMs) &&
                reviewedMs >= startMs &&
                reviewedMs <= endMs
            ) {
                periodRatingSum += Number(order.review.rating);
                periodReviewCount += 1;
            }
        }
    }

    const terminalOrders = completedOrders + cancelledOrders;
    const completionRate =
        terminalOrders > 0
            ? round1((completedOrders / terminalOrders) * 100)
            : null;

    const prevTerminalOrders = prevCompletedOrders + prevCancelledOrders;
    const previousCompletionRate =
        prevTerminalOrders > 0
            ? round1((prevCompletedOrders / prevTerminalOrders) * 100)
            : null;

    const completionTrendDelta =
        completionRate !== null && previousCompletionRate !== null
            ? round1(completionRate - previousCompletionRate)
            : null;

    // 3. Rating & Breakdown
    const ratingCounts: Record<number, number> = {
        5: 0,
        4: 0,
        3: 0,
        2: 0,
        1: 0,
    };
    let overallRatingSum = 0;

    for (const r of source.allReviewedOrders) {
        const raw = Number(r.rating || 0);
        if (raw <= 0) continue;
        const stars = Math.min(5, Math.max(1, Math.round(raw)));
        ratingCounts[stars] = (ratingCounts[stars] || 0) + 1;
        overallRatingSum += raw;
    }

    const overallReviewCountFromOrders = source.allReviewedOrders.length;
    const overallTotalReviews = Math.max(
        overallReviewCountFromOrders,
        Number(source.providerTotalReviews || 0)
    );
    const overallAverageRating =
        overallReviewCountFromOrders > 0
            ? round1(overallRatingSum / overallReviewCountFromOrders)
            : overallTotalReviews > 0
              ? round1(Number(source.providerAverageRating || 0))
              : 0;

    const ratingBreakdown: ProviderRatingBreakdownItem[] = [5, 4, 3, 2, 1].map(
        (stars) => {
            const count = ratingCounts[stars] || 0;
            const percentage =
                overallReviewCountFromOrders > 0
                    ? Math.round((count / overallReviewCountFromOrders) * 100)
                    : 0;
            return { stars, count, percentage };
        }
    );

    const periodAverageRating =
        periodReviewCount > 0
            ? round1(periodRatingSum / periodReviewCount)
            : null;

    // 4. Response Time (Quote createdAt - ServiceRequest createdAt)
    let currentRespMinutesSum = 0;
    let currentRespSamples = 0;
    let prevRespMinutesSum = 0;
    let prevRespSamples = 0;

    for (const qr of source.quoteResponses) {
        if (!qr.quoteCreatedAt || !qr.requestCreatedAt) continue;
        const quoteMs = new Date(qr.quoteCreatedAt).getTime();
        const reqMs = new Date(qr.requestCreatedAt).getTime();
        if (Number.isNaN(quoteMs) || Number.isNaN(reqMs) || quoteMs < reqMs) {
            continue;
        }
        const diffMinutes = (quoteMs - reqMs) / (1000 * 60);

        if (quoteMs >= startMs && quoteMs <= endMs) {
            currentRespMinutesSum += diffMinutes;
            currentRespSamples += 1;
        } else if (quoteMs >= prevStartMs && quoteMs <= prevEndMs) {
            prevRespMinutesSum += diffMinutes;
            prevRespSamples += 1;
        }
    }

    const avgResponseMinutes =
        currentRespSamples > 0
            ? Math.round(currentRespMinutesSum / currentRespSamples)
            : null;
    const previousAvgResponseMinutes =
        prevRespSamples > 0
            ? Math.round(prevRespMinutesSum / prevRespSamples)
            : null;
    const deltaMinutes =
        avgResponseMinutes !== null && previousAvgResponseMinutes !== null
            ? avgResponseMinutes - previousAvgResponseMinutes
            : null;

    const trend: ProviderMetricsTrendPoint[] = buckets.map(
        ({ label, fullLabel, earnings, grossVolume: gv, completedOrders: co, totalOrders: to }) => ({
            label,
            fullLabel,
            earnings,
            grossVolume: gv,
            completedOrders: co,
            totalOrders: to,
        })
    );

    return {
        providerId: source.providerId,
        providerUserId: source.providerUserId,
        businessName: source.businessName,
        period,
        range: {
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
        },
        earnings: {
            totalEarnings,
            grossVolume,
            commissionPaid,
            refundedAmount,
            previousPeriodEarnings,
            trendPercent: earningsTrendPercent,
        },
        completion: {
            completionRate,
            previousCompletionRate,
            trendDeltaPercent: completionTrendDelta,
            totalOrders,
            completedOrders,
            activeOrders,
            cancelledOrders,
        },
        rating: {
            periodAverageRating,
            periodReviewCount,
            overallAverageRating,
            overallTotalReviews,
            ratingBreakdown,
        },
        responseTime: {
            avgResponseMinutes,
            previousAvgResponseMinutes,
            deltaMinutes,
            sampleCount: currentRespSamples,
            configuredBaseline: source.configuredResponseBaseline || "15 Min",
        },
        trend,
    };
}

export async function fetchProviderPerformanceMetrics(params: {
    providerId: string;
    providerUserId: string;
    businessName: string;
    averageRating: number;
    totalReviews: number;
    avgResponseTime: string;
    period: ProviderMetricsPeriod;
}): Promise<ProviderPerformanceMetricsResponseDTO> {
    const { prevStartDate, endDate } = resolvePeriodRange(params.period);

    const candidateObjectIds: mongoose.Types.ObjectId[] = [];
    if (mongoose.Types.ObjectId.isValid(params.providerId)) {
        candidateObjectIds.push(new mongoose.Types.ObjectId(params.providerId));
    }
    if (
        mongoose.Types.ObjectId.isValid(params.providerUserId) &&
        params.providerUserId !== params.providerId
    ) {
        candidateObjectIds.push(
            new mongoose.Types.ObjectId(params.providerUserId)
        );
    }

    const [ledgerEntries, orders, reviewedOrders, quotes] = await Promise.all([
        PlatformCommissionLedgerModel.find({
            $or: [
                { providerId: { $in: candidateObjectIds } },
                ...(mongoose.Types.ObjectId.isValid(params.providerUserId)
                    ? [
                          {
                              providerUserId: new mongoose.Types.ObjectId(
                                  params.providerUserId
                              ),
                          },
                      ]
                    : []),
            ],
            createdAt: { $gte: prevStartDate, $lte: endDate },
        })
            .select(
                "grossAmount commissionAmount providerEarnings refundedAmount status createdAt"
            )
            .lean<LedgerMetricsInput[]>(),

        OrderModel.find({
            providerId: { $in: candidateObjectIds },
            createdAt: { $gte: prevStartDate, $lte: endDate },
        })
            .select(
                "status createdAt completionDetails.completedAt review.rating review.reviewedAt"
            )
            .lean<OrderMetricsInput[]>(),

        OrderModel.find({
            providerId: { $in: candidateObjectIds },
            "review.rating": { $exists: true, $ne: null },
        })
            .select("review.rating")
            .lean<Array<{ review?: { rating?: number } }>>(),

        QuoteModel.find({
            providerId: { $in: candidateObjectIds },
            createdAt: { $gte: prevStartDate, $lte: endDate },
        })
            .select("requestId createdAt")
            .lean<Array<{ requestId: mongoose.Types.ObjectId; createdAt: Date }>>(),
    ]);

    let quoteResponses: QuoteResponseMetricsInput[] = [];
    if (quotes.length > 0) {
        const requestIds = Array.from(
            new Set(quotes.map((q) => q.requestId.toString()))
        )
            .filter((id) => mongoose.Types.ObjectId.isValid(id))
            .map((id) => new mongoose.Types.ObjectId(id));

        const requests =
            requestIds.length > 0
                ? await ServiceRequestModel.find({
                      _id: { $in: requestIds },
                  })
                      .select("_id createdAt")
                      .lean<Array<{ _id: mongoose.Types.ObjectId; createdAt: Date }>>()
                : [];

        const reqCreatedMap = new Map<string, Date>();
        for (const req of requests) {
            if (req.createdAt) {
                reqCreatedMap.set(req._id.toString(), req.createdAt);
            }
        }

        quoteResponses = quotes.map((q) => ({
            quoteCreatedAt: q.createdAt,
            requestCreatedAt: reqCreatedMap.get(q.requestId.toString()),
        }));
    }

    const allReviewedOrders = reviewedOrders
        .map((o) => ({ rating: Number(o.review?.rating || 0) }))
        .filter((r) => r.rating > 0);

    return aggregateProviderMetricsFromRecords(
        {
            providerId: params.providerId,
            providerUserId: params.providerUserId,
            businessName: params.businessName,
            providerAverageRating: params.averageRating,
            providerTotalReviews: params.totalReviews,
            configuredResponseBaseline: params.avgResponseTime,
            ledgerEntries,
            orders,
            allReviewedOrders,
            quoteResponses,
        },
        params.period
    );
}
