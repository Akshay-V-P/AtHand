import { describe, test } from "node:test";
import assert from "node:assert";
import { ToggleFavoriteUseCase } from "./application/usecases/ToggleFavoriteUseCase";
import { GetFavoriteIdsUseCase } from "./application/usecases/GetFavoriteIdsUseCase";
import { GetFavoriteProvidersUseCase } from "./application/usecases/GetFavoriteProvidersUseCase";
import { FavoriteController } from "./presentation/controllers/FavoriteController";
import { IFavoriteRepository } from "./domain/repositories/IFavoriteRepository";
import { Favorite, FavoriteProviderSummary } from "./domain/entities/Favorite";
import { IProviderRepository } from "../provider/domain/repositories/IProviderRepository";
import { ProviderStatus } from "../provider/domain/enums/ProviderStatus";
import { BadRequestError } from "../../shared/errors/BadRequestError";
import { NotFoundError } from "../../shared/errors/NotFoundError";
import { AppError } from "../../shared/errors/AppError";

class InMemoryFavoriteRepository implements IFavoriteRepository {
    private items: Favorite[] = [];

    async exists(userId: string, providerId: string): Promise<boolean> {
        return this.items.some((f) => f.userId === userId && f.providerId === providerId);
    }

    async add(userId: string, providerId: string): Promise<Favorite> {
        const existing = this.items.find(
            (f) => f.userId === userId && f.providerId === providerId
        );
        if (existing) return existing;
        const created: Favorite = {
            id: `fav_${this.items.length + 1}`,
            userId,
            providerId,
            createdAt: new Date(),
        };
        this.items.push(created);
        return created;
    }

    async remove(userId: string, providerId: string): Promise<boolean> {
        const before = this.items.length;
        this.items = this.items.filter(
            (f) => !(f.userId === userId && f.providerId === providerId)
        );
        return this.items.length < before;
    }

    async findProviderIdsByUserId(userId: string): Promise<string[]> {
        return this.items.filter((f) => f.userId === userId).map((f) => f.providerId);
    }

    async findFavoriteProvidersByUserId(userId: string): Promise<FavoriteProviderSummary[]> {
        return this.items
            .filter((f) => f.userId === userId)
            .map((f) => ({
                id: f.providerId,
                favoriteId: f.id || "fav_1",
                businessName: "CoolTech Care",
                categoryName: "Appliances",
                location: { city: "Kochi" },
                averageRating: 4.8,
                totalReviews: 10,
                completedJobs: 20,
                experience: 5,
                status: "ACTIVE",
                profilePhotoUrl: null,
                serviceNames: ["AC Servicing"],
                startingPrice: 499,
                favoritedAt: (f.createdAt || new Date()).toISOString(),
            }));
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

describe("Favorite Module Test Suite", () => {
    const validUserId = "65f1a2b3c4d5e6f7a8b9c0d1";
    const validProviderId = "65f1a2b3c4d5e6f7a8b9c0d2";
    const blockedProviderId = "65f1a2b3c4d5e6f7a8b9c0d3";

    const createProviderRepoMock = () =>
        ({
            findPublicById: async (id: string) => {
                if (id === validProviderId) {
                    return { id: validProviderId, status: ProviderStatus.ACTIVE };
                }
                if (id === blockedProviderId) {
                    return { id: blockedProviderId, status: ProviderStatus.BLOCKED };
                }
                return null;
            },
        } as unknown as IProviderRepository);

    test("1. ToggleFavoriteUseCase adds then removes an active provider", async () => {
        const repo = new InMemoryFavoriteRepository();
        const useCase = new ToggleFavoriteUseCase(repo, createProviderRepoMock());

        const added = await useCase.execute({ userId: validUserId, providerId: validProviderId });
        assert.strictEqual(added.isFavorite, true);
        assert.deepStrictEqual(await repo.findProviderIdsByUserId(validUserId), [validProviderId]);

        const removed = await useCase.execute({ userId: validUserId, providerId: validProviderId });
        assert.strictEqual(removed.isFavorite, false);
        assert.deepStrictEqual(await repo.findProviderIdsByUserId(validUserId), []);
    });

    test("2. ToggleFavoriteUseCase rejects invalid IDs and missing/blocked providers", async () => {
        const repo = new InMemoryFavoriteRepository();
        const useCase = new ToggleFavoriteUseCase(repo, createProviderRepoMock());

        await assert.rejects(
            () => useCase.execute({ userId: validUserId, providerId: "bad-id" }),
            (err: unknown) => err instanceof BadRequestError
        );

        await assert.rejects(
            () => useCase.execute({ userId: validUserId, providerId: blockedProviderId }),
            (err: unknown) => err instanceof NotFoundError
        );
    });

    test("3. FavoriteController endpoints return expected responses and reject unauthenticated requests", async () => {
        const repo = new InMemoryFavoriteRepository();
        const providerRepo = createProviderRepoMock();
        const controller = new FavoriteController(
            new ToggleFavoriteUseCase(repo, providerRepo),
            new GetFavoriteIdsUseCase(repo),
            new GetFavoriteProvidersUseCase(repo)
        );

        const unauthRes = createMockResponse();
        let unauthErr: unknown;
        await controller.getFavoriteProviders({ user: undefined } as any, unauthRes, (err) => {
            unauthErr = err;
        });
        assert.ok(unauthErr instanceof AppError);
        assert.strictEqual(unauthErr.statusCode, 401);

        const toggleRes = createMockResponse();
        await controller.toggleFavorite(
            { user: { id: validUserId }, params: { providerId: validProviderId } } as any,
            toggleRes,
            () => {}
        );
        assert.strictEqual(toggleRes.statusCode, 200);
        assert.strictEqual(toggleRes.body.data.isFavorite, true);

        const idsRes = createMockResponse();
        await controller.getFavoriteIds({ user: { id: validUserId } } as any, idsRes, () => {});
        assert.strictEqual(idsRes.statusCode, 200);
        assert.deepStrictEqual(idsRes.body.data, [validProviderId]);

        const listRes = createMockResponse();
        await controller.getFavoriteProviders(
            { user: { id: validUserId } } as any,
            listRes,
            () => {}
        );
        assert.strictEqual(listRes.statusCode, 200);
        assert.strictEqual(listRes.body.data.length, 1);
        assert.strictEqual(listRes.body.data[0].id, validProviderId);
    });
});
