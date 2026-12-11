import { describe, test } from "node:test";
import assert from "node:assert";
import { GetPopularServicesUsecase } from "./application/usecases/GetPopularServicesUsecase";
import { ProviderServiceController } from "./presentation/controllers/ProviderServiceController";
import {
    PopularServiceDto,
    PopularServicesFilter,
} from "./application/dtos/ProviderServiceDTOs";
import { IProviderServiceRepository } from "./domain/repositories/IProviderServiceRepository";
import { PricingType } from "./domain/enums/PricingType";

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

describe("Popular Services Test Suite", () => {
    const sampleService: PopularServiceDto = {
        id: "svc_1",
        name: "AC Servicing",
        description: "Complete split AC cleaning",
        media: ["media/ac.jpg"],
        startingPrice: 799,
        pricingType: PricingType.FLAT_FEE,
        categoryId: "cat_1",
        categoryName: "Home Appliances",
        providerId: "prov_1",
        providerName: "CoolTech Care",
        providerRating: 4.8,
        providerTotalReviews: 24,
        providerCompletedJobs: 40,
        providerLocation: "Kochi",
        distanceKm: 3.2,
    };

    test("1. GetPopularServicesUsecase clamps limit and falls back when geo radius yields empty results", async () => {
        const calls: PopularServicesFilter[] = [];
        const repoMock = {
            findPopularServices: async (filter: PopularServicesFilter) => {
                calls.push(filter);
                if (filter.radiusKm) {
                    return [];
                }
                return [sampleService];
            },
        } as unknown as IProviderServiceRepository;

        const usecase = new GetPopularServicesUsecase(repoMock);
        const result = await usecase.execute({
            limit: 100,
            lat: 9.9312,
            lng: 76.2673,
            radiusKm: 25,
            categoryId: "cat_1",
        });

        assert.strictEqual(calls.length, 2);
        assert.strictEqual(calls[0].limit, 20);
        assert.strictEqual(calls[0].radiusKm, 25);
        assert.strictEqual(calls[1].radiusKm, undefined);
        assert.strictEqual(calls[1].lat, 9.9312);
        assert.strictEqual(result.length, 1);
        assert.strictEqual(result[0].name, "AC Servicing");
    });

    test("2. GetPopularServicesUsecase does not re-query when geo search finds matches", async () => {
        let callCount = 0;
        const repoMock = {
            findPopularServices: async () => {
                callCount += 1;
                return [sampleService];
            },
        } as unknown as IProviderServiceRepository;

        const usecase = new GetPopularServicesUsecase(repoMock);
        const result = await usecase.execute({
            limit: 8,
            lat: 9.9312,
            lng: 76.2673,
            radiusKm: 25,
        });

        assert.strictEqual(callCount, 1);
        assert.strictEqual(result.length, 1);
    });

    test("3. ProviderServiceController.getPopular parses query params and returns 200", async () => {
        let capturedFilter: PopularServicesFilter | null = null;
        const usecase = new GetPopularServicesUsecase({
            findPopularServices: async (filter: PopularServicesFilter) => {
                capturedFilter = filter;
                return [sampleService];
            },
        } as unknown as IProviderServiceRepository);

        const controller = new ProviderServiceController(
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            usecase
        );
        const req: any = {
            query: {
                limit: "6",
                categoryId: "cat_1",
                lat: "9.9312",
                lng: "76.2673",
                radius: "15",
            },
        };
        const res = createMockResponse();
        let nextErr: unknown;

        await controller.getPopular(req, res, (err) => {
            nextErr = err;
        });

        assert.strictEqual(nextErr, undefined);
        assert.strictEqual(res.statusCode, 200);
        assert.ok(capturedFilter);
        assert.strictEqual((capturedFilter as PopularServicesFilter).limit, 6);
        assert.strictEqual((capturedFilter as PopularServicesFilter).categoryId, "cat_1");
        assert.strictEqual((capturedFilter as PopularServicesFilter).lat, 9.9312);
        assert.strictEqual((capturedFilter as PopularServicesFilter).lng, 76.2673);
        assert.strictEqual((capturedFilter as PopularServicesFilter).radiusKm, 15);
        assert.strictEqual(res.body.data.length, 1);
    });
});
