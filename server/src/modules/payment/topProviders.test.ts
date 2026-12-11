import { describe, test } from "node:test";
import assert from "node:assert";
import { resolveFinanceDateRange } from "./application/utils/FinanceDateRange";
import { GetTopProvidersUseCase } from "./application/usecases/GetTopProvidersUseCase";
import {
    AdminFinanceReportInput,
    GetAdminFinanceReportUseCase,
} from "./application/usecases/GetAdminFinanceReportUseCase";
import { PaymentController } from "./presentation/controllers/PaymentController";
import { UserRole } from "../auth/domain/enum/UserRole";
import { AppError } from "../../shared/errors/AppError";
import { BadRequestError } from "../../shared/errors/BadRequestError";
import { TopProvidersFilter } from "./domain/interfaces/ICommissionLedgerRepository";

function createMockResponse() {
    const res: any = {
        statusCode: 200,
        body: null,
        status(code: number) {
            this.statusCode = code;
            return this;
        },
        json(payload: unknown) {
            this.body = payload;
            return this;
        },
    };
    return res;
}

describe("Finance Date Range & Top Providers Test Suite", () => {
    const fixedNow = new Date(2026, 11, 2, 14, 30, 0); // Wed Dec 2, 2026

    test("1. resolveFinanceDateRange resolves ALL, WEEK, MONTH, YEAR presets cleanly", () => {
        const allRange = resolveFinanceDateRange(undefined, undefined, "ALL", fixedNow);
        assert.strictEqual(allRange.startDate, undefined);
        assert.strictEqual(allRange.endDate, undefined);

        const weekRange = resolveFinanceDateRange(undefined, undefined, "WEEK", fixedNow);
        assert.ok(weekRange.startDate && weekRange.endDate);
        // Monday Nov 30, 2026 -> Sunday Dec 6, 2026
        assert.strictEqual(weekRange.startDate.getFullYear(), 2026);
        assert.strictEqual(weekRange.startDate.getMonth(), 10);
        assert.strictEqual(weekRange.startDate.getDate(), 30);
        assert.strictEqual(weekRange.endDate.getMonth(), 11);
        assert.strictEqual(weekRange.endDate.getDate(), 6);

        const monthRange = resolveFinanceDateRange(undefined, undefined, "MONTH", fixedNow);
        assert.ok(monthRange.startDate && monthRange.endDate);
        assert.strictEqual(monthRange.startDate.getMonth(), 11);
        assert.strictEqual(monthRange.startDate.getDate(), 1);
        assert.strictEqual(monthRange.endDate.getMonth(), 11);
        assert.strictEqual(monthRange.endDate.getDate(), 31);

        const yearRange = resolveFinanceDateRange(undefined, undefined, "YEAR", fixedNow);
        assert.ok(yearRange.startDate && yearRange.endDate);
        assert.strictEqual(yearRange.startDate.getFullYear(), 2026);
        assert.strictEqual(yearRange.startDate.getMonth(), 0);
        assert.strictEqual(yearRange.startDate.getDate(), 1);
        assert.strictEqual(yearRange.endDate.getMonth(), 11);
        assert.strictEqual(yearRange.endDate.getDate(), 31);
    });

    test("2. resolveFinanceDateRange rejects invalid or inverted dates", () => {
        assert.throws(
            () => resolveFinanceDateRange("not-a-date", undefined),
            (err: unknown) => err instanceof BadRequestError
        );
        assert.throws(
            () => resolveFinanceDateRange("2026-12-10T00:00:00.000Z", "2026-12-01T00:00:00.000Z"),
            (err: unknown) => err instanceof BadRequestError
        );
        assert.throws(
            () => resolveFinanceDateRange(undefined, undefined, "QUARTER"),
            (err: unknown) => err instanceof BadRequestError
        );
    });

    test("3. GetTopProvidersUseCase clamps pagination bounds and forwards filters", async () => {
        let capturedFilter: TopProvidersFilter | null = null;
        const mockRepo = {
            getTopProviders: async (filter: TopProvidersFilter) => {
                capturedFilter = filter;
                return {
                    items: [
                        {
                            providerId: "prov_1",
                            providerUserId: "user_1",
                            businessName: "Apex Repairs",
                            totalOrders: 5,
                            totalGrossAmount: 10000,
                            totalProviderEarnings: 8800,
                            totalCommissionAmount: 1200,
                            totalRefundedAmount: 0,
                            effectiveCommissionRate: 12,
                        },
                    ],
                    total: 1,
                    page: filter.page,
                    totalPages: 1,
                };
            },
        } as any;

        const useCase = new GetTopProvidersUseCase(mockRepo);
        const result = await useCase.execute({
            page: -2,
            limit: 500,
            sortBy: "commissionAmount",
            search: "Apex",
        });

        assert.ok(capturedFilter);
        assert.strictEqual((capturedFilter as TopProvidersFilter).page, 1);
        assert.strictEqual((capturedFilter as TopProvidersFilter).limit, 50);
        assert.strictEqual((capturedFilter as TopProvidersFilter).sortBy, "commissionAmount");
        assert.strictEqual(result.items[0].businessName, "Apex Repairs");
    });

    test("4. PaymentController.getTopProviders returns 200 for admin and forwards validated params", async () => {
        let receivedFilter: TopProvidersFilter | null = null;
        const controller = new PaymentController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            { execute: async () => ({}) } as any,
            { execute: async () => ({}) } as any,
            {
                execute: async (filter: TopProvidersFilter) => {
                    receivedFilter = filter;
                    return {
                        items: [],
                        total: 0,
                        page: filter.page,
                        totalPages: 1,
                    };
                },
            } as any,
            { execute: async () => ({}) } as any
        );

        const req: any = {
            user: { id: "admin_1", role: [UserRole.ADMIN], sessionId: "sess_1" },
            query: {
                page: "2",
                limit: "15",
                sortBy: "commissionAmount",
                search: "QuickFix",
                startDate: "2026-12-01T00:00:00.000Z",
                endDate: "2026-12-31T23:59:59.999Z",
            },
        };
        const res = createMockResponse();
        let capturedErr: unknown;

        await controller.getTopProviders(req, res, (err) => {
            capturedErr = err;
        });

        assert.strictEqual(capturedErr, undefined);
        assert.strictEqual(res.statusCode, 200);
        assert.ok(receivedFilter);
        assert.strictEqual((receivedFilter as TopProvidersFilter).page, 2);
        assert.strictEqual((receivedFilter as TopProvidersFilter).limit, 15);
        assert.strictEqual((receivedFilter as TopProvidersFilter).sortBy, "commissionAmount");
        assert.strictEqual((receivedFilter as TopProvidersFilter).search, "QuickFix");
        assert.ok((receivedFilter as TopProvidersFilter).startDate instanceof Date);
        assert.ok((receivedFilter as TopProvidersFilter).endDate instanceof Date);
    });

    test("5. PaymentController.getTopProviders rejects non-admin caller with 403", async () => {
        const controller = new PaymentController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            { execute: async () => ({}) } as any,
            { execute: async () => ({}) } as any,
            { execute: async () => ({}) } as any,
            { execute: async () => ({}) } as any
        );

        const req: any = {
            user: { id: "user_1", role: [UserRole.PROVIDER], sessionId: "sess_2" },
            query: {},
        };
        const res = createMockResponse();
        let capturedErr: unknown;

        await controller.getTopProviders(req, res, (err) => {
            capturedErr = err;
        });

        assert.ok(capturedErr instanceof AppError);
        assert.strictEqual(capturedErr.statusCode, 403);
    });

    test("6. GetAdminFinanceReportUseCase fetches summary and scoped datasets", async () => {
        const calls: string[] = [];
        const mockRepo = {
            getFinancialSummary: async () => {
                calls.push("summary");
                return {
                    totalGrossAmount: 5000,
                    totalCommissionAmount: 500,
                    totalProviderEarnings: 4500,
                    totalAllocations: 2,
                    totalRefundedAmount: 0,
                };
            },
            findAllForReport: async () => {
                calls.push("ledger");
                return { items: [{ id: "l1" }], total: 1, truncated: false };
            },
            getTopProvidersForReport: async () => {
                calls.push("providers");
                return { items: [{ providerId: "p1" }], total: 1, truncated: false };
            },
        } as any;

        const useCase = new GetAdminFinanceReportUseCase(mockRepo);

        const ledgerOnly = await useCase.execute({ scope: "ledger", status: "ALLOCATED" });
        assert.deepStrictEqual(calls, ["summary", "ledger"]);
        assert.ok(ledgerOnly.ledger);
        assert.strictEqual(ledgerOnly.topProviders, undefined);

        calls.length = 0;
        const fullReport = await useCase.execute({ scope: "all", sortBy: "grossAmount" });
        assert.deepStrictEqual(calls, ["summary", "ledger", "providers"]);
        assert.ok(fullReport.ledger && fullReport.topProviders);
        assert.strictEqual(fullReport.summary.totalGrossAmount, 5000);
    });

    test("7. PaymentController.getFinanceReport validates scope, forwards filters, and rejects non-admin", async () => {
        let receivedInput: AdminFinanceReportInput | null = null;
        const controller = new PaymentController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            { execute: async () => ({}) } as any,
            { execute: async () => ({}) } as any,
            { execute: async () => ({}) } as any,
            {
                execute: async (input: AdminFinanceReportInput) => {
                    receivedInput = input;
                    return {
                        generatedAt: "2026-12-11T00:00:00.000Z",
                        scope: input.scope,
                        summary: {
                            totalGrossAmount: 0,
                            totalCommissionAmount: 0,
                            totalProviderEarnings: 0,
                            totalAllocations: 0,
                            totalRefundedAmount: 0,
                        },
                    };
                },
            } as any
        );

        const adminReq: any = {
            user: { id: "admin_1", role: [UserRole.ADMIN], sessionId: "sess_1" },
            query: {
                scope: "ledger",
                status: "ALLOCATED",
                providerId: "prov_1",
                search: "ORD-1",
                sortBy: "grossAmount",
                startDate: "2026-12-01T00:00:00.000Z",
                endDate: "2026-12-31T23:59:59.999Z",
            },
        };
        const res = createMockResponse();
        let capturedErr: unknown;

        await controller.getFinanceReport(adminReq, res, (err) => {
            capturedErr = err;
        });

        assert.strictEqual(capturedErr, undefined);
        assert.strictEqual(res.statusCode, 200);
        assert.ok(receivedInput);
        assert.strictEqual((receivedInput as AdminFinanceReportInput).scope, "ledger");
        assert.strictEqual((receivedInput as AdminFinanceReportInput).status, "ALLOCATED");
        assert.strictEqual((receivedInput as AdminFinanceReportInput).providerId, "prov_1");
        assert.strictEqual((receivedInput as AdminFinanceReportInput).search, "ORD-1");

        // Invalid scope -> 400
        let invalidScopeErr: unknown;
        await controller.getFinanceReport(
            {
                user: { id: "admin_1", role: [UserRole.ADMIN], sessionId: "sess_1" },
                query: { scope: "invalid" },
            } as any,
            createMockResponse(),
            (err) => {
                invalidScopeErr = err;
            }
        );
        assert.ok(invalidScopeErr instanceof BadRequestError);

        // Non-admin -> 403
        let nonAdminErr: unknown;
        await controller.getFinanceReport(
            {
                user: { id: "user_1", role: [UserRole.USER], sessionId: "sess_2" },
                query: {},
            } as any,
            createMockResponse(),
            (err) => {
                nonAdminErr = err;
            }
        );
        assert.ok(nonAdminErr instanceof AppError);
        assert.strictEqual((nonAdminErr as AppError).statusCode, 403);
    });
});
