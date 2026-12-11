import { describe, test } from "node:test";
import assert from "node:assert";
import { ProviderServiceController } from "./presentation/controllers/ProviderServiceController";
import { GetNearbyServicesUsecase } from "./application/usecases/GetNearbyServicesUsecase";
import { NearbyServicesFilter } from "./application/dtos/ProviderServiceDTOs";
import { IProviderServiceRepository } from "./domain/repositories/IProviderServiceRepository";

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

describe("GetNearbyServicesController & Filter Parsing Test Suite", () => {
    test("1. Parses urgency, radius, sort, and zero coordinates accurately without falsy coercion", async () => {
        let capturedFilter: NearbyServicesFilter | null = null;
        const repoMock = {
            findNearbyServices: async (filter: NearbyServicesFilter) => {
                capturedFilter = filter;
                return {
                    items: [],
                    totalItems: 0,
                    page: filter.page,
                    limit: filter.limit,
                    totalPages: 0,
                };
            },
        } as unknown as IProviderServiceRepository;

        const controller = new ProviderServiceController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            new GetNearbyServicesUsecase(repoMock),
            {} as any
        );

        const req: any = {
            query: {
                page: "2",
                limit: "9",
                lat: "0",
                lng: "76.2673",
                radius: "25",
                urgency: "Emergency",
                sort: "startingPrice",
                sortOrder: "asc",
                categoryId: "65f1a2b3c4d5e6f7a8b9c0d1",
                search: "AC repair",
            },
        };
        const res = createMockResponse();
        let nextErr: unknown;

        await controller.getNearby(req, res, (err) => {
            nextErr = err;
        });

        assert.strictEqual(nextErr, undefined);
        assert.strictEqual(res.statusCode, 200);
        assert.ok(capturedFilter);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).page, 2);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).limit, 9);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).lat, 0);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).lng, 76.2673);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).radiusKm, 25);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).urgency, "Emergency");
        assert.strictEqual((capturedFilter as NearbyServicesFilter).sortField, "startingPrice");
        assert.strictEqual((capturedFilter as NearbyServicesFilter).sortOrder, "asc");
        assert.strictEqual(
            (capturedFilter as NearbyServicesFilter).categoryId,
            "65f1a2b3c4d5e6f7a8b9c0d1"
        );
        assert.strictEqual((capturedFilter as NearbyServicesFilter).search, "AC repair");
    });

    test("2. Defaults to null coordinates and 15km radius when lat/lng are omitted", async () => {
        let capturedFilter: NearbyServicesFilter | null = null;
        const repoMock = {
            findNearbyServices: async (filter: NearbyServicesFilter) => {
                capturedFilter = filter;
                return {
                    items: [],
                    totalItems: 0,
                    page: 1,
                    limit: 10,
                    totalPages: 0,
                };
            },
        } as unknown as IProviderServiceRepository;

        const controller = new ProviderServiceController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            new GetNearbyServicesUsecase(repoMock),
            {} as any
        );

        const req: any = { query: { urgency: "Within 24h" } };
        const res = createMockResponse();

        await controller.getNearby(req, res, () => {});

        assert.strictEqual(res.statusCode, 200);
        assert.ok(capturedFilter);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).lat, null);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).lng, null);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).radiusKm, 15);
        assert.strictEqual((capturedFilter as NearbyServicesFilter).urgency, "Within 24h");
    });
});
