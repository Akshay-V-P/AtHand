import { ICategoryRepository } from "../../../category/domain/repositories/ICategoryRepository";
import { IServiceRequestDraftGenerator } from "../interfaces/IServiceRequestDraftGenerator";

interface GenerateServiceRequestDraftInput {
    appliance?: string;
    symptoms: string[];
    checksPerformed: {
        check: string;
        result: string;
    }[];
    diagnosis?: string;
}

export class GenerateServiceRequestDraftUsecase {
    constructor(
        private readonly categoryRepository: ICategoryRepository,
        private readonly draftGenerator: IServiceRequestDraftGenerator
    ) {}

    async execute(input: GenerateServiceRequestDraftInput) {
        const categories =
            await this.categoryRepository.findActiveForDropdown();

        const generated = await this.draftGenerator.generate({
            ...input,
            availableCategories: categories.map(category => category.name),
        });

        const normalize = (value: string) =>
            value.trim().toLowerCase();

        const generatedCategoryName = generated.categoryName?.trim();

        const matchedCategory = generatedCategoryName
            ? categories.find(
                category =>
                    normalize(category.name) ===
                    normalize(generatedCategoryName)
            )
            : undefined;
        
        const finalDraft = {
            title: generated.title,
            description: generated.description,
            categoryId: matchedCategory?.id ?? null,
            categoryName: matchedCategory?.name ?? null,
            productBrand: "",
            productModel: "",
        }
        console.log("=================Final Draft================")
        console.log(finalDraft)

        return {
            title: generated.title,
            description: generated.description,
            categoryId: matchedCategory?.id ?? null,
            categoryName: matchedCategory?.name ?? null,
            productBrand: "",
            productModel: "",
        };
    }
}