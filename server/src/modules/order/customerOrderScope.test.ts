import { describe, test } from "node:test";
import assert from "node:assert";
import { OrderController } from "./presentation/controllers/OrderController";
import { GetOrderUseCase } from "./application/usecases/GetOrderUseCase";
import { CustomerEstimateDecisionUseCase } from "./application/usecases/CustomerEstimateDecisionUseCase";
import { CustomerOrdersFilterOptions, OrderRepository } from "./infrastructure/database/repositories/OrderRepository";
import { OrderStatus } from "./domain/enums/OrderStatus";
import { ServiceRequestStatus } from "../service-request/domain/enums/ServiceRequestStatus";
import { IServiceRequestRepository } from "../service-request/domain/repositories/IServiceRequestRepository";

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

describe("Customer Order History Scope & Declined Estimate Sync Test Suite", () => {
    test("1. OrderController.getCustomerOrders forwards scope=history and status filter", async () => {
        let capturedOptions: CustomerOrdersFilterOptions | undefined;
        const repoMock = {
            findByCustomerId: async (
                _customerId: string,
                _page: number,
                _limit: number,
                options?: CustomerOrdersFilterOptions
            ) => {
                capturedOptions = options;
                return { data: [], total: 0 };
            },
        } as unknown as OrderRepository;

        const controller = new OrderController(
            {} as any,
            new GetOrderUseCase(repoMock),
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any
        );

        const res = createMockResponse();
        await controller.getCustomerOrders(
            {
                user: { id: "cust_1" },
                query: { page: "1", limit: "10", scope: "history", status: "COMPLETED" },
            } as any,
            res,
            () => {}
        );

        assert.strictEqual(res.statusCode, 200);
        assert.deepStrictEqual(capturedOptions, {
            scope: "history",
            status: "COMPLETED",
        });
    });

    test("2. CustomerEstimateDecisionUseCase DECLINE marks linked ServiceRequest as CANCELLED", async () => {
        let updatedRequestStatus: ServiceRequestStatus | undefined;

        const orderRepoMock = {
            findById: async () => ({
                id: "order_1",
                orderNumber: "REP-1001",
                requestId: "req_1",
                customerId: "cust_1",
                providerId: "prov_1",
                status: OrderStatus.ESTIMATE_PENDING_APPROVAL,
                repairEstimate: {
                    items: [{ title: "Part", amount: 500 }],
                    laborCost: 200,
                    partsCost: 500,
                    totalAmount: 700,
                    status: "PENDING",
                },
            }),
            update: async (_id: string, updates: any) => ({
                id: "order_1",
                orderNumber: "REP-1001",
                requestId: "req_1",
                customerId: "cust_1",
                providerId: "prov_1",
                ...updates,
            }),
        } as unknown as OrderRepository;

        const serviceRequestRepoMock = {
            update: async (_id: string, updates: any) => {
                updatedRequestStatus = updates.status;
                return null;
            },
        } as unknown as IServiceRequestRepository;

        const useCase = new CustomerEstimateDecisionUseCase(
            orderRepoMock,
            serviceRequestRepoMock
        );

        const result = await useCase.execute({
            orderId: "order_1",
            customerId: "cust_1",
            action: "DECLINE",
            rejectionReason: "Too expensive",
        });

        assert.strictEqual(result.status, OrderStatus.CLOSED_WITHOUT_REPAIR);
        assert.strictEqual(updatedRequestStatus, ServiceRequestStatus.CANCELLED);
    });
});
