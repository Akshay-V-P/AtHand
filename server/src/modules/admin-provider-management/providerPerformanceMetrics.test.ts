import { describe, test } from "node:test";
import assert from "node:assert";
import { aggregateProviderMetricsFromRecords } from "./infrastructure/database/queries/providerPerformanceMetricsQuery";
import { GetProviderPerformanceMetricsUsecase } from "./application/usecases/GetProviderPerformanceMetricsUsecase";
import { OrderStatus } from "../order/domain/enums/OrderStatus";
import type { IProviderRepository } from "../provider/domain/repositories/IProviderRepository";

describe("Admin Provider Performance Metrics Test Suite", () => {
    test("1. aggregates earnings (including partial/full refunds), completion rate, rating, response time, and period trends", () => {
        const refDate = new Date(2026, 11, 3, 12, 0, 0, 0); // Dec 3, 2026

        const result = aggregateProviderMetricsFromRecords(
            {
                providerId: "prov_1",
                providerUserId: "user_1",
                businessName: "CoolFix Appliances",
                providerAverageRating: 4.5,
                providerTotalReviews: 2,
                configuredResponseBaseline: "15 Min",
                ledgerEntries: [
                    // Current 7d: ₹1000 net + ₹500 gross with ₹250 refund (50% retained => ₹200 net)
                    {
                        grossAmount: 1200,
                        commissionAmount: 200,
                        providerEarnings: 1000,
                        refundedAmount: 0,
                        status: "ALLOCATED",
                        createdAt: new Date(2026, 11, 2, 14, 0, 0),
                    },
                    {
                        grossAmount: 500,
                        commissionAmount: 100,
                        providerEarnings: 400,
                        refundedAmount: 250,
                        status: "PARTIALLY_REFUNDED",
                        createdAt: new Date(2026, 11, 3, 10, 0, 0),
                    },
                    {
                        grossAmount: 300,
                        commissionAmount: 50,
                        providerEarnings: 250,
                        refundedAmount: 300,
                        status: "REFUNDED",
                        createdAt: new Date(2026, 11, 1, 9, 0, 0),
                    },
                    // Previous 7d (Nov 20 - Nov 26): ₹600 net
                    {
                        grossAmount: 700,
                        commissionAmount: 100,
                        providerEarnings: 600,
                        refundedAmount: 0,
                        status: "ALLOCATED",
                        createdAt: new Date(2026, 10, 23, 11, 0, 0),
                    },
                ],
                orders: [
                    {
                        status: OrderStatus.COMPLETED,
                        createdAt: new Date(2026, 11, 2, 10, 0, 0),
                        completionDetails: {
                            completedAt: new Date(2026, 11, 2, 13, 0, 0),
                        },
                        review: {
                            rating: 5,
                            reviewedAt: new Date(2026, 11, 2, 15, 0, 0),
                        },
                    },
                    {
                        status: OrderStatus.COMPLETED,
                        createdAt: new Date(2026, 11, 3, 9, 0, 0),
                        completionDetails: {
                            completedAt: new Date(2026, 11, 3, 11, 0, 0),
                        },
                        review: {
                            rating: 4,
                            reviewedAt: new Date(2026, 11, 3, 11, 30, 0),
                        },
                    },
                    {
                        status: OrderStatus.IN_PROGRESS,
                        createdAt: new Date(2026, 11, 3, 8, 0, 0),
                    },
                    {
                        status: OrderStatus.CANCELLED,
                        createdAt: new Date(2026, 11, 1, 8, 0, 0),
                    },
                    // Previous period: 1 completed, 1 cancelled => 50%
                    {
                        status: OrderStatus.COMPLETED,
                        createdAt: new Date(2026, 10, 23, 10, 0, 0),
                    },
                    {
                        status: OrderStatus.CANCELLED,
                        createdAt: new Date(2026, 10, 24, 10, 0, 0),
                    },
                ],
                allReviewedOrders: [{ rating: 5 }, { rating: 4 }],
                quoteResponses: [
                    // 10 mins
                    {
                        requestCreatedAt: new Date(2026, 11, 2, 10, 0, 0),
                        quoteCreatedAt: new Date(2026, 11, 2, 10, 10, 0),
                    },
                    // 20 mins -> avg 15 mins
                    {
                        requestCreatedAt: new Date(2026, 11, 3, 10, 0, 0),
                        quoteCreatedAt: new Date(2026, 11, 3, 10, 20, 0),
                    },
                    // Previous period: 25 mins -> delta = -10 mins (10m faster)
                    {
                        requestCreatedAt: new Date(2026, 10, 24, 10, 0, 0),
                        quoteCreatedAt: new Date(2026, 10, 24, 10, 25, 0),
                    },
                ],
            },
            "7d",
            refDate
        );

        assert.strictEqual(result.earnings.totalEarnings, 1200);
        assert.strictEqual(result.earnings.previousPeriodEarnings, 600);
        assert.strictEqual(result.earnings.trendPercent, 100);

        // 2 completed / (2 completed + 1 cancelled) = 66.7%
        assert.strictEqual(result.completion.completedOrders, 2);
        assert.strictEqual(result.completion.activeOrders, 1);
        assert.strictEqual(result.completion.cancelledOrders, 1);
        assert.strictEqual(result.completion.totalOrders, 4);
        assert.strictEqual(result.completion.completionRate, 66.7);
        assert.strictEqual(result.completion.previousCompletionRate, 50);
        assert.strictEqual(result.completion.trendDeltaPercent, 16.7);

        assert.strictEqual(result.rating.periodAverageRating, 4.5);
        assert.strictEqual(result.rating.periodReviewCount, 2);
        assert.strictEqual(result.rating.overallAverageRating, 4.5);
        assert.strictEqual(result.rating.overallTotalReviews, 2);

        assert.strictEqual(result.responseTime.avgResponseMinutes, 15);
        assert.strictEqual(result.responseTime.previousAvgResponseMinutes, 25);
        assert.strictEqual(result.responseTime.deltaMinutes, -10);
        assert.strictEqual(result.responseTime.sampleCount, 2);

        assert.strictEqual(result.trend.length, 7);
        const totalBucketEarnings = result.trend.reduce(
            (sum, b) => sum + b.earnings,
            0
        );
        assert.strictEqual(totalBucketEarnings, 1200);
    });

    test("2. handles unreviewed zero-activity provider without exposing fake rating default or NaN", () => {
        const result = aggregateProviderMetricsFromRecords(
            {
                providerId: "prov_2",
                providerUserId: "user_2",
                businessName: "Fresh Tech",
                providerAverageRating: 1, // Mongoose default when unreviewed
                providerTotalReviews: 0,
                configuredResponseBaseline: "15 Min",
                ledgerEntries: [],
                orders: [],
                allReviewedOrders: [],
                quoteResponses: [],
            },
            "30d",
            new Date(2026, 11, 3, 12, 0, 0, 0)
        );

        assert.strictEqual(result.earnings.totalEarnings, 0);
        assert.strictEqual(result.earnings.trendPercent, null);
        assert.strictEqual(result.completion.completionRate, null);
        assert.strictEqual(result.rating.overallAverageRating, 0);
        assert.strictEqual(result.rating.overallTotalReviews, 0);
        assert.strictEqual(result.responseTime.avgResponseMinutes, null);
        assert.strictEqual(result.trend.length, 10);
    });

    test("3. usecase rejects invalid providerId and invalid period", async () => {
        const mockRepo = {} as IProviderRepository;
        const usecase = new GetProviderPerformanceMetricsUsecase(mockRepo);

        await assert.rejects(
            () => usecase.execute({ providerId: "bad-id", period: "7d" }),
            (err: any) => err.statusCode === 400
        );

        await assert.rejects(
            () =>
                usecase.execute({
                    providerId: "507f1f77bcf86cd799439011",
                    period: "365d" as any,
                }),
            (err: any) => err.statusCode === 400
        );
    });
});
