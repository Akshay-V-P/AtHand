import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { ActiveProviderMiddleware } from "./ActiveProviderMiddleware";
import { ProviderStatus } from "../../../provider/domain/enums/ProviderStatus";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { OrderController } from "../../../order/presentation/controllers/OrderController";
import { AppError } from "../../../../shared/errors/AppError";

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

describe("ActiveProviderMiddleware & Provider Endpoint Guard Suite", () => {
    test("1. Rejects with 401 when req.user is missing", async () => {
        const middleware = new ActiveProviderMiddleware({
            findByUserId: async () => null,
        } as unknown as IProviderRepository);

        const req: any = {};
        const res = createMockResponse();
        let nextCalled = false;

        await middleware.execute(req, res, () => {
            nextCalled = true;
        });

        assert.equal(nextCalled, false);
        assert.equal(res.statusCode, 401);
        assert.equal(res.body.success, false);
    });

    test("2. Rejects with 403 when user has no provider account", async () => {
        const middleware = new ActiveProviderMiddleware({
            findByUserId: async () => null,
        } as unknown as IProviderRepository);

        const req: any = { user: { id: "user_1" } };
        const res = createMockResponse();
        let nextCalled = false;

        await middleware.execute(req, res, () => {
            nextCalled = true;
        });

        assert.equal(nextCalled, false);
        assert.equal(res.statusCode, 403);
        assert.equal(res.body.message, "Provider account required");
    });

    test("3. Rejects with 403 when provider account is DRAFT, PENDING, or BLOCKED", async () => {
        for (const status of [
            ProviderStatus.DRAFT,
            ProviderStatus.PENDING,
            ProviderStatus.BLOCKED,
        ]) {
            const middleware = new ActiveProviderMiddleware({
                findByUserId: async () => ({
                    id: "prov_1",
                    userId: "user_1",
                    status,
                }),
            } as unknown as IProviderRepository);

            const req: any = { user: { id: "user_1" } };
            const res = createMockResponse();
            let nextCalled = false;

            await middleware.execute(req, res, () => {
                nextCalled = true;
            });

            assert.equal(nextCalled, false);
            assert.equal(res.statusCode, 403);
            assert.equal(res.body.message, "Provider account is not active");
        }
    });

    test("4. Attaches req.provider and calls next() for ACTIVE provider", async () => {
        const middleware = new ActiveProviderMiddleware({
            findByUserId: async () => ({
                id: "prov_active_1",
                userId: "user_1",
                status: ProviderStatus.ACTIVE,
            }),
        } as unknown as IProviderRepository);

        const req: any = { user: { id: "user_1" } };
        const res = createMockResponse();
        let nextCalled = false;

        await middleware.execute(req, res, () => {
            nextCalled = true;
        });

        assert.equal(nextCalled, true);
        assert.deepEqual(req.provider, {
            id: "prov_active_1",
            userId: "user_1",
            status: ProviderStatus.ACTIVE,
        });
    });

    test("5. OrderController.getProviderOrders scopes to req.provider.id and rejects mismatched providerId", async () => {
        let capturedProviderId = "";
        const controller = new OrderController(
            {} as any,
            {
                getProviderOrders: async (providerId: string) => {
                    capturedProviderId = providerId;
                    return { items: [], totalCount: 0, totalPages: 1, currentPage: 1 };
                },
            } as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any
        );

        const okRes = createMockResponse();
        await controller.getProviderOrders(
            {
                user: { id: "user_1" },
                provider: { id: "prov_active_1", userId: "user_1", status: ProviderStatus.ACTIVE },
                query: {},
            } as any,
            okRes,
            (err) => {
                if (err) throw err;
            }
        );

        assert.equal(okRes.statusCode, 200);
        assert.equal(capturedProviderId, "prov_active_1");

        let capturedErr: unknown;
        await controller.getProviderOrders(
            {
                user: { id: "user_1" },
                provider: { id: "prov_active_1", userId: "user_1", status: ProviderStatus.ACTIVE },
                query: { providerId: "prov_other_999" },
            } as any,
            createMockResponse(),
            (err) => {
                capturedErr = err;
            }
        );

        assert.ok(capturedErr instanceof AppError);
        assert.equal((capturedErr as AppError).statusCode, 403);
    });
});
