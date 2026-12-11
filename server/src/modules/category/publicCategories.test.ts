import { describe, test } from "node:test";
import assert from "node:assert";
import { GetPublicCategoriesUsecase } from "./application/usecases/GetPublicCategoriesUsecase";
import { CategoryController } from "./presentation/controllers/CategoryController";
import { ICategoryRepository, PublicCategoryItem } from "./domain/repositories/ICategoryRepository";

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

describe("Public Categories Test Suite", () => {
    test("1. GetPublicCategoriesUsecase returns active categories with expert counts", async () => {
        const sampleCategories: PublicCategoryItem[] = [
            {
                id: "cat_1",
                name: "Electronics",
                slug: "electronics",
                description: "Device repair",
                expertCount: 12,
            },
            {
                id: "cat_2",
                name: "Plumbing",
                slug: "plumbing",
                expertCount: 5,
            },
        ];

        const repoMock = {
            findActivePublicCategories: async () => sampleCategories,
        } as unknown as ICategoryRepository;

        const usecase = new GetPublicCategoriesUsecase(repoMock);
        const result = await usecase.execute();

        assert.strictEqual(result.length, 2);
        assert.strictEqual(result[0].name, "Electronics");
        assert.strictEqual(result[0].expertCount, 12);
    });

    test("2. CategoryController.getPublicCategories responds 200 with category list", async () => {
        const categories: PublicCategoryItem[] = [
            { id: "cat_1", name: "Appliances", slug: "appliances", expertCount: 3 },
        ];
        const usecase = new GetPublicCategoriesUsecase({
            findActivePublicCategories: async () => categories,
        } as unknown as ICategoryRepository);

        const controller = new CategoryController({} as any, usecase);
        const res = createMockResponse();
        let nextErr: unknown;

        await controller.getPublicCategories({} as any, res, (err) => {
            nextErr = err;
        });

        assert.strictEqual(nextErr, undefined);
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.body.success, true);
        assert.deepStrictEqual(res.body.data, categories);
    });
});
