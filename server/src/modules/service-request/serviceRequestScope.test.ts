import { describe, test } from "node:test";
import assert from "node:assert";
import { ServiceRequestController } from "./presentation/controllers/ServiceRequestController";
import { GetUserServiceRequestsUseCase } from "./application/usecases/GetUserServiceRequestsUseCase";
import { IServiceRequestRepository } from "./domain/repositories/IServiceRequestRepository";
import { ServiceRequestStatus } from "./domain/enums/ServiceRequestStatus";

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

describe("GetServiceRequestsController Scope Filtering Test Suite", () => {
    test("1. scope=active filters by OPEN, QUOTING, QUOTE_ACCEPTED, IN_PROGRESS", async () => {
        let capturedStatuses: ServiceRequestStatus[] | undefined;
        const repoMock = {
            findByUserId: async (
                _userId: string,
                _page: number,
                _limit: number,
                _status?: ServiceRequestStatus,
                statuses?: ServiceRequestStatus[]
            ) => {
                capturedStatuses = statuses;
                return { data: [], total: 0 };
            },
        } as unknown as IServiceRequestRepository;

        const controller = new ServiceRequestController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            new GetUserServiceRequestsUseCase(repoMock),
            {} as any
        );
        const res = createMockResponse();

        await controller.list(
            { user: { id: "user_1" }, query: { scope: "active", page: "1", limit: "10" } } as any,
            res,
            () => {}
        );

        assert.strictEqual(res.statusCode, 200);
        assert.deepStrictEqual(capturedStatuses, [
            ServiceRequestStatus.OPEN,
            ServiceRequestStatus.QUOTING,
            ServiceRequestStatus.QUOTE_ACCEPTED,
            ServiceRequestStatus.IN_PROGRESS,
        ]);
    });

    test("2. scope=open filters strictly by OPEN and QUOTING", async () => {
        let capturedStatuses: ServiceRequestStatus[] | undefined;
        const repoMock = {
            findByUserId: async (
                _userId: string,
                _page: number,
                _limit: number,
                _status?: ServiceRequestStatus,
                statuses?: ServiceRequestStatus[]
            ) => {
                capturedStatuses = statuses;
                return { data: [], total: 0 };
            },
        } as unknown as IServiceRequestRepository;

        const controller = new ServiceRequestController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            new GetUserServiceRequestsUseCase(repoMock),
            {} as any
        );
        const res = createMockResponse();

        await controller.list(
            { user: { id: "user_1" }, query: { scope: "open" } } as any,
            res,
            () => {}
        );

        assert.strictEqual(res.statusCode, 200);
        assert.deepStrictEqual(capturedStatuses, [
            ServiceRequestStatus.OPEN,
            ServiceRequestStatus.QUOTING,
        ]);
    });

    test("3. explicit status overrides scopeStatuses for targeted filtering", async () => {
        let capturedStatus: ServiceRequestStatus | undefined;
        let capturedStatuses: ServiceRequestStatus[] | undefined;
        const repoMock = {
            findByUserId: async (
                _userId: string,
                _page: number,
                _limit: number,
                status?: ServiceRequestStatus,
                statuses?: ServiceRequestStatus[]
            ) => {
                capturedStatus = status;
                capturedStatuses = statuses;
                return { data: [], total: 0 };
            },
        } as unknown as IServiceRequestRepository;

        const controller = new ServiceRequestController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            new GetUserServiceRequestsUseCase(repoMock),
            {} as any
        );
        const res = createMockResponse();

        await controller.list(
            {
                user: { id: "user_1" },
                query: { scope: "history", status: ServiceRequestStatus.CANCELLED },
            } as any,
            res,
            () => {}
        );

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(capturedStatus, ServiceRequestStatus.CANCELLED);
        assert.strictEqual(capturedStatuses, undefined);
    });
});
