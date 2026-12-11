import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { NextFunction, Request, Response } from "express";
import { BadRequestError } from "../../shared/errors/BadRequestError";
import { HttpStatus } from "../../shared/enums/HttpStatus";
import { UserRole } from "../auth/domain/enum/UserRole";
import { AdminDashboardDTO } from "./application/dtos/AdminDashboardDTO";
import { GetAdminDashboardUseCase } from "./application/usecases/GetAdminDashboardUseCase";
import {
    buildRevenueSeries,
    computeRevenueTrendPercent,
    FetchAdminDashboardParams,
} from "./infrastructure/database/queries/adminDashboardQuery";
import { AdminDashboardController } from "./presentation/controllers/AdminDashboardController";

const sampleDashboard: AdminDashboardDTO = {
    period: "MONTH",
    granularity: "monthly",
    kpis: {
        totalGrossRevenue: 54000,
        totalCommissionRevenue: 6480,
        revenueTrendPercent: 18.5,
        settledOrdersCount: 24,
        activeProvidersCount: 18,
        totalProvidersCount: 22,
        topProviderLocation: "Kochi",
        activeUsersCount: 140,
        totalUsersCount: 165,
        verifiedUsersCount: 132,
        pendingApprovalsCount: 3,
    },
    revenueSeries: [
        {
            label: "Nov",
            fullLabel: "Nov 2026",
            grossRevenue: 32000,
            commissionRevenue: 3840,
            ordersCount: 14,
        },
        {
            label: "Dec",
            fullLabel: "Dec 2026",
            grossRevenue: 54000,
            commissionRevenue: 6480,
            ordersCount: 24,
        },
    ],
    categoriesBreakdown: {
        totalActiveCategories: 4,
        totalCategorizedServices: 20,
        items: [
            {
                categoryId: "cat-1",
                name: "Appliance Repair",
                serviceCount: 12,
                percentage: 60,
                color: "#2563eb",
            },
            {
                categoryId: "cat-2",
                name: "Plumbing",
                serviceCount: 8,
                percentage: 40,
                color: "#4f46e5",
            },
        ],
    },
    recentActivity: [],
};

describe("Admin Dashboard analytics & controller test suite", () => {
    test("buildRevenueSeries builds 6 monthly buckets and aggregates matching entries", () => {
        const refDate = new Date(2026, 11, 15, 12, 0, 0); // Dec 15, 2026
        const series = buildRevenueSeries(
            [
                {
                    grossAmount: 1500,
                    commissionAmount: 180,
                    createdAt: new Date(2026, 11, 2, 10, 0, 0),
                },
                {
                    grossAmount: 2500,
                    commissionAmount: 300,
                    createdAt: new Date(2026, 11, 10, 14, 0, 0),
                },
                {
                    grossAmount: 1000,
                    commissionAmount: 120,
                    createdAt: new Date(2026, 9, 5, 9, 0, 0),
                },
            ],
            "monthly",
            refDate
        );

        assert.equal(series.length, 6);
        assert.equal(series[5].grossRevenue, 4000);
        assert.equal(series[5].commissionRevenue, 480);
        assert.equal(series[5].ordersCount, 2);
        assert.equal(series[3].grossRevenue, 1000);
        assert.equal(series[4].grossRevenue, 0);
    });

    test("buildRevenueSeries builds 8 weekly buckets across week ranges", () => {
        const refDate = new Date(2026, 11, 16, 12, 0, 0); // Wednesday Dec 16, 2026
        const series = buildRevenueSeries(
            [
                {
                    grossAmount: 3000,
                    commissionAmount: 360,
                    createdAt: new Date(2026, 11, 15, 10, 0, 0),
                },
            ],
            "weekly",
            refDate
        );

        assert.equal(series.length, 8);
        assert.equal(series[7].grossRevenue, 3000);
        assert.equal(series[7].ordersCount, 1);
        assert.equal(series[0].grossRevenue, 0);
    });

    test("computeRevenueTrendPercent handles bounded, zero-baseline, and unbounded ranges", () => {
        assert.equal(computeRevenueTrendPercent(12000, 10000, true), 20);
        assert.equal(computeRevenueTrendPercent(8000, 10000, true), -20);
        assert.equal(computeRevenueTrendPercent(5000, 0, true), 100);
        assert.equal(computeRevenueTrendPercent(0, 0, true), 0);
        assert.equal(computeRevenueTrendPercent(12000, 10000, false), null);
    });

    test("GetAdminDashboardUseCase normalizes params and resolves period date bounds", async () => {
        const capturedCalls: FetchAdminDashboardParams[] = [];
        const usecase = new GetAdminDashboardUseCase(async (params) => {
            capturedCalls.push(params);
            return sampleDashboard;
        });

        const result = await usecase.execute({
            period: "week",
            granularity: "weekly",
        });

        assert.equal(result.kpis.totalGrossRevenue, 54000);
        assert.equal(capturedCalls.length, 1);
        const captured = capturedCalls[0];
        assert.equal(captured.period, "WEEK");
        assert.equal(captured.granularity, "weekly");
        assert.ok(captured.startDate instanceof Date);
        assert.ok(captured.endDate instanceof Date);

        await assert.rejects(
            () =>
                usecase.execute({
                    startDate: "2026-12-10",
                    endDate: "2026-12-01",
                }),
            BadRequestError
        );
    });

    test("AdminDashboardController enforces ADMIN role and responds 200", async () => {
        const usecase = new GetAdminDashboardUseCase(async () => sampleDashboard);
        const controller = new AdminDashboardController(usecase);

        let statusCode = 0;
        let jsonBody: Record<string, unknown> = {};
        const makeRes = () =>
            ({
                status(code: number) {
                    statusCode = code;
                    return this;
                },
                json(payload: Record<string, unknown>) {
                    jsonBody = payload;
                    return this;
                },
            }) as unknown as Response;

        const next: NextFunction = (err) => {
            if (err) throw err;
        };

        await controller.getDashboard({ query: {} } as unknown as Request, makeRes(), next);
        assert.equal(statusCode, HttpStatus.UNAUTHORIZED);

        await controller.getDashboard(
            { user: { id: "u-1", role: [UserRole.USER] }, query: {} } as unknown as Request,
            makeRes(),
            next
        );
        assert.equal(statusCode, HttpStatus.FORBIDDEN);

        await controller.getDashboard(
            {
                user: { id: "admin-1", role: [UserRole.ADMIN] },
                query: { period: "MONTH", granularity: "monthly" },
            } as unknown as Request,
            makeRes(),
            next
        );
        assert.equal(statusCode, HttpStatus.OK);
        assert.equal(jsonBody.success, true);
        assert.deepEqual(jsonBody.data, sampleDashboard);
    });
});
