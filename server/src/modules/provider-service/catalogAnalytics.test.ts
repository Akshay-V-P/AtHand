import { describe, test, TestContext } from "node:test";
import assert from "node:assert/strict";
import { Request, Response, NextFunction } from "express";
import { AppError } from "../../shared/errors/AppError";
import { HttpStatus } from "../../shared/enums/HttpStatus";
import { OrderModel } from "../order/infrastructure/database/models/OrderModel";
import UserModel from "../auth/infrastructure/database/models/UserModel";

const stubPublicProfileModels = (t: TestContext) => {
    const makeChain = <T,>(resolved: T) => {
        const chain = {
            select: () => chain,
            populate: () => chain,
            sort: () => chain,
            limit: () => chain,
            lean: async () => resolved,
        };
        return chain;
    };
    t.mock.method(UserModel, "findById", () => makeChain(null));
    t.mock.method(UserModel, "find", () => makeChain([]));
    t.mock.method(OrderModel, "find", () => makeChain([]));
    t.mock.method(OrderModel, "countDocuments", async () => 0);
};
import { Provider } from "../provider/domain/entities/Provider";
import { ProviderStatus } from "../provider/domain/enums/ProviderStatus";
import { IProviderRepository } from "../provider/domain/repositories/IProviderRepository";
import { GetPublicProviderProfileUsecase } from "../provider/application/usecases/GetPublicProviderProfileUsecase";
import { ProviderCatalogAnalyticsDTO } from "./application/dtos/ProviderServiceDTOs";
import { GetProviderCatalogAnalyticsUsecase } from "./application/usecases/GetProviderCatalogAnalyticsUsecase";
import { ProviderService } from "./domain/entities/ProviderService";
import { PricingType } from "./domain/enums/PricingType";
import { ProviderServiceStatus } from "./domain/enums/ProviderServiceStatus";
import { IProviderServiceRepository } from "./domain/repositories/IProviderServiceRepository";
import { ProviderServiceController } from "./presentation/controllers/ProviderServiceController";

const buildMockProvider = (id = "prov-1", userId = "user-1"): Provider =>
    new Provider(
        userId,
        "FixIt Pro",
        "Alex",
        "9876543210",
        "alex@example.com",
        "cat-1",
        {
            address: {
                street: "Main St",
                city: "Kochi",
                district: "Ernakulam",
                state: "Kerala",
                pincode: "682001",
            },
            coordinates: {
                type: "Point",
                coordinates: [76.2673, 9.9312],
            },
        },
        15,
        ProviderStatus.ACTIVE,
        5,
        4.8,
        12,
        24,
        id,
        "Trusted repair specialist"
    );

const sampleAnalytics: ProviderCatalogAnalyticsDTO = {
    totalServices: 2,
    activeServices: 1,
    inactiveServices: 1,
    blockedServices: 0,
    profileViews: 25,
    totalServiceViews: 40,
    totalDirectRequests: 5,
    overallConversionRate: 20,
    services: [
        {
            serviceId: "svc-1",
            name: "AC Maintenance",
            categoryName: "Appliances",
            status: ProviderServiceStatus.ACTIVE,
            isAvailable: true,
            views: 30,
            directRequestsCount: 5,
            conversionRate: 16.7,
            mtdNetEarnings: 4500,
            performanceTag: "TOP PERFORMER",
        },
        {
            serviceId: "svc-2",
            name: "Filter Replacement",
            categoryName: "Appliances",
            status: ProviderServiceStatus.INACTIVE,
            isAvailable: false,
            views: 10,
            directRequestsCount: 0,
            conversionRate: 0,
            mtdNetEarnings: 0,
            performanceTag: "DRAFT",
        },
    ],
};

describe("Provider catalog analytics & profile view tracking", () => {
    test("GetProviderCatalogAnalyticsUsecase returns analytics for authenticated provider", async () => {
        let capturedProviderId = "";
        const usecase = new GetProviderCatalogAnalyticsUsecase(
            {
                getCatalogAnalytics: async (providerId: string) => {
                    capturedProviderId = providerId;
                    return sampleAnalytics;
                },
            } as unknown as IProviderServiceRepository,
            {
                findByUserId: async () => buildMockProvider("prov-1", "user-1"),
            } as unknown as IProviderRepository
        );

        const result = await usecase.execute({
            userId: "user-1",
            requestedProviderId: "prov-1",
        });

        assert.equal(capturedProviderId, "prov-1");
        assert.equal(result.profileViews, 25);
        assert.equal(result.overallConversionRate, 20);
        assert.equal(result.services.length, 2);
    });

    test("GetProviderCatalogAnalyticsUsecase rejects missing provider or mismatched providerId", async () => {
        const missingUsecase = new GetProviderCatalogAnalyticsUsecase(
            {} as IProviderServiceRepository,
            {
                findByUserId: async () => null,
            } as unknown as IProviderRepository
        );

        await assert.rejects(
            () => missingUsecase.execute({ userId: "unknown-user" }),
            (err: unknown) =>
                err instanceof AppError && err.statusCode === HttpStatus.NOT_FOUND
        );

        const forbiddenUsecase = new GetProviderCatalogAnalyticsUsecase(
            {} as IProviderServiceRepository,
            {
                findByUserId: async () => buildMockProvider("prov-1", "user-1"),
            } as unknown as IProviderRepository
        );

        await assert.rejects(
            () =>
                forbiddenUsecase.execute({
                    userId: "user-1",
                    requestedProviderId: "prov-other",
                }),
            (err: unknown) =>
                err instanceof AppError && err.statusCode === HttpStatus.FORBIDDEN
        );
    });

    test("ProviderServiceController.getCatalogAnalytics enforces auth and returns 200 payload", async () => {
        const usecase = new GetProviderCatalogAnalyticsUsecase(
            {
                getCatalogAnalytics: async () => sampleAnalytics,
            } as unknown as IProviderServiceRepository,
            {
                findByUserId: async () => buildMockProvider("prov-1", "user-1"),
            } as unknown as IProviderRepository
        );
        const controller = new ProviderServiceController(
            {} as any,
            {} as any,
            {} as any,
            usecase,
            {} as any,
            {} as any,
            {} as any,
            {} as any
        );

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

        await controller.getCatalogAnalytics({ query: {} } as unknown as Request, makeRes(), next);
        assert.equal(statusCode, HttpStatus.UNAUTHORIZED);

        await controller.getCatalogAnalytics(
            {
                user: { id: "user-1" },
                query: { providerId: "prov-1" },
            } as unknown as Request,
            makeRes(),
            next
        );
        assert.equal(statusCode, HttpStatus.OK);
        assert.equal(jsonBody.success, true);
        assert.deepEqual(jsonBody.data, sampleAnalytics);
    });

    test("GetPublicProviderProfileUsecase tracks profileViews and available service views", async (t) => {
        stubPublicProfileModels(t);

        const validProviderId = "507f1f77bcf86cd799439011";
        const incrementedProfiles: string[] = [];
        const incrementedServiceBatches: string[][] = [];

        const availableService = new ProviderService(
            validProviderId,
            "507f1f77bcf86cd799439012",
            "AC Maintenance",
            "Full checkup",
            [],
            true,
            true,
            false,
            10,
            599,
            PricingType.FLAT_FEE,
            true,
            ProviderServiceStatus.ACTIVE,
            "507f1f77bcf86cd799439021"
        );
        const unavailableService = new ProviderService(
            validProviderId,
            "507f1f77bcf86cd799439012",
            "Paused Service",
            "Hidden",
            [],
            true,
            false,
            false,
            10,
            499,
            PricingType.FLAT_FEE,
            false,
            ProviderServiceStatus.ACTIVE,
            "507f1f77bcf86cd799439022"
        );

        const usecase = new GetPublicProviderProfileUsecase(
            {
                findPublicById: async () => buildMockProvider(validProviderId, "507f1f77bcf86cd799439001"),
                findNearbyPublicProviders: async () => [],
                incrementProfileViews: async (providerId: string) => {
                    incrementedProfiles.push(providerId);
                },
            } as unknown as IProviderRepository,
            {
                findAll: async () => ({
                    items: [availableService, unavailableService],
                    totalCount: 2,
                    totalPages: 1,
                    currentPage: 1,
                }),
                incrementServiceViews: async (serviceIds: string[]) => {
                    incrementedServiceBatches.push(serviceIds);
                },
            } as unknown as IProviderServiceRepository
        );

        const result = await usecase.execute({ providerId: validProviderId });
        assert.equal(result.services.length, 1);
        assert.deepEqual(incrementedProfiles, [validProviderId]);
        assert.deepEqual(incrementedServiceBatches, [["507f1f77bcf86cd799439021"]]);
    });

    test("GetPublicProviderProfileUsecase still returns profile when view tracking fails", async (t) => {
        stubPublicProfileModels(t);

        const validProviderId = "507f1f77bcf86cd799439011";
        const usecase = new GetPublicProviderProfileUsecase(
            {
                findPublicById: async () => buildMockProvider(validProviderId, "507f1f77bcf86cd799439001"),
                findNearbyPublicProviders: async () => [],
                incrementProfileViews: async () => {
                    throw new Error("Simulated write failure");
                },
            } as unknown as IProviderRepository,
            {
                findAll: async () => ({
                    items: [],
                    totalCount: 0,
                    totalPages: 1,
                    currentPage: 1,
                }),
            } as unknown as IProviderServiceRepository
        );

        const result = await usecase.execute({ providerId: validProviderId });
        assert.equal(result.provider.id, validProviderId);
    });
});
