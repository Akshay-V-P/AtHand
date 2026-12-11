import { describe, test } from "node:test";
import assert from "node:assert";
import { AdminAuthMiddleware } from "./AdminAuthMiddleware";
import { ITokenService, JwtPayload, RegTokenPayload } from "../../domain/services/ITokenService";
import { UserRole } from "../../domain/enum/UserRole";
import { PaymentController } from "../../../payment/presentation/controllers/PaymentController";
import { AppError } from "../../../../shared/errors/AppError";

class StubTokenService implements ITokenService {
    constructor(private readonly tokens: Record<string, JwtPayload>) {}

    generateAccessToken(): string {
        return "";
    }
    generateRefreshToken(): string {
        return "";
    }
    generateRegistrationToken(): string {
        return "";
    }
    verifyAccessToken(token: string): JwtPayload {
        const payload = this.tokens[token];
        if (!payload) {
            throw new Error("Invalid token");
        }
        return payload;
    }
    verifyRefreshToken(): JwtPayload {
        throw new Error("Not implemented");
    }
    verifyRegistrationToken(): RegTokenPayload {
        throw new Error("Not implemented");
    }
}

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

describe("AdminAuthMiddleware & PaymentController admin finance routes", () => {
    const tokenService = new StubTokenService({
        valid_admin_token: {
            id: "admin_1",
            role: [UserRole.ADMIN],
            sessionId: "sess_admin",
        },
        valid_user_token: {
            id: "user_1",
            role: [UserRole.USER, UserRole.PROVIDER],
            sessionId: "sess_user",
        },
    });

    const middleware = new AdminAuthMiddleware(tokenService);

    test("1. Rejects with 401 when adminAccessToken is missing even if accessToken exists", () => {
        const req: any = {
            cookies: { accessToken: "valid_user_token" },
            headers: {},
            query: {},
        };
        const res = createMockResponse();
        let nextCalled = false;

        middleware.execute(req, res, () => {
            nextCalled = true;
        });

        assert.strictEqual(nextCalled, false);
        assert.strictEqual(res.statusCode, 401);
        assert.strictEqual(res.body.success, false);
    });

    test("2. Allows admin request using adminAccessToken even when user accessToken is also present and no admin header/query is sent", () => {
        const req: any = {
            cookies: {
                accessToken: "valid_user_token",
                adminAccessToken: "valid_admin_token",
            },
            headers: {},
            query: {},
        };
        const res = createMockResponse();
        let nextCalled = false;

        middleware.execute(req, res, () => {
            nextCalled = true;
        });

        assert.strictEqual(nextCalled, true);
        assert.strictEqual(req.user?.id, "admin_1");
        assert.deepStrictEqual(req.user?.role, [UserRole.ADMIN]);
    });

    test("3. Rejects with 403 when adminAccessToken lacks ADMIN role", () => {
        const req: any = {
            cookies: { adminAccessToken: "valid_user_token" },
            headers: {},
            query: {},
        };
        const res = createMockResponse();
        let nextCalled = false;

        middleware.execute(req, res, () => {
            nextCalled = true;
        });

        assert.strictEqual(nextCalled, false);
        assert.strictEqual(res.statusCode, 403);
        assert.strictEqual(res.body.message, "Forbidden: Admin access required");
    });

    test("4. Rejects with 401 when adminAccessToken is invalid/expired", () => {
        const req: any = {
            cookies: { adminAccessToken: "tampered_token" },
            headers: {},
            query: {},
        };
        const res = createMockResponse();
        let nextCalled = false;

        middleware.execute(req, res, () => {
            nextCalled = true;
        });

        assert.strictEqual(nextCalled, false);
        assert.strictEqual(res.statusCode, 401);
        assert.strictEqual(res.body.success, false);
    });

    test("5. PaymentController.getFinancialSummary and getCommissionLedger succeed for verified admin user", async () => {
        const summaryData = {
            totalGrossAmount: 3000,
            totalCommissionAmount: 240,
            totalProviderEarnings: 2760,
            totalAllocations: 1,
            totalRefundedAmount: 0,
        };
        const ledgerData = {
            items: [{ id: "ledger_1", orderId: "order_1", grossAmount: 3000 }],
            total: 1,
            page: 1,
            totalPages: 1,
        };

        const controller = new PaymentController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            { execute: async () => summaryData } as any,
            { execute: async () => ledgerData } as any,
            { execute: async () => ({ items: [], total: 0, page: 1, totalPages: 1 }) } as any,
            { execute: async () => ({}) } as any
        );

        const req: any = {
            user: { id: "admin_1", role: [UserRole.ADMIN], sessionId: "sess_admin" },
            query: {},
        };

        const summaryRes = createMockResponse();
        let summaryErr: unknown;
        await controller.getFinancialSummary(req, summaryRes, (err) => {
            summaryErr = err;
        });
        assert.strictEqual(summaryErr, undefined);
        assert.strictEqual(summaryRes.statusCode, 200);
        assert.deepStrictEqual(summaryRes.body.data, summaryData);

        const ledgerRes = createMockResponse();
        let ledgerErr: unknown;
        await controller.getCommissionLedger(req, ledgerRes, (err) => {
            ledgerErr = err;
        });
        assert.strictEqual(ledgerErr, undefined);
        assert.strictEqual(ledgerRes.statusCode, 200);
        assert.deepStrictEqual(ledgerRes.body.data, ledgerData);
    });

    test("6. PaymentController forwards 403 AppError when req.user lacks ADMIN role", async () => {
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
            user: { id: "user_1", role: [UserRole.USER], sessionId: "sess_user" },
            query: {},
        };
        const res = createMockResponse();
        let capturedErr: unknown;

        await controller.getFinancialSummary(req, res, (err) => {
            capturedErr = err;
        });

        assert.ok(capturedErr instanceof AppError);
        assert.strictEqual(capturedErr.statusCode, 403);
        assert.strictEqual(capturedErr.message, "Forbidden: Admin access required");
    });
});
