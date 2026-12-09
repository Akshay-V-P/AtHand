import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { Category } from "../../domain/entities/Category";
import { ICategoryRepository } from "../../domain/repositories/ICategoryRepository";
import { UpdateCategoryDTO } from "../dtos/UpdateCategoryDTO";
import { validateCategoryPricingBounds } from "./CreateCategoryUsecase";

export class UpdateCategoryUsecase implements IUsecase<UpdateCategoryDTO, Category> {

    constructor(
        private readonly categoryRepository: ICategoryRepository
    ) {}

    async execute(data: UpdateCategoryDTO): Promise<Category> {

        const existingCategory =
            await this.categoryRepository.findById(data.id);

        if (!existingCategory) {
            throw new NotFoundError("Category not found");
        }

        const categoryWithSlug =
            await this.categoryRepository.findBySlug(data.slug);

        if (
            categoryWithSlug &&
            categoryWithSlug.id !== data.id
        ) {
            throw new BadRequestError("Category with this slug already exists");
        }

        const bounds = validateCategoryPricingBounds({
            minTravelFee: data.minTravelFee ?? existingCategory.minTravelFee,
            maxTravelFee: data.maxTravelFee ?? existingCategory.maxTravelFee,
            minDiagnosticFee: data.minDiagnosticFee ?? existingCategory.minDiagnosticFee,
            maxDiagnosticFee: data.maxDiagnosticFee ?? existingCategory.maxDiagnosticFee,
        });

        const updatedCategory = new Category(
            data.name,
            data.description,
            data.commissionPercentage,
            data.slug,
            data.icon,
            existingCategory.status,
            data.id,
            bounds.minTravelFee,
            bounds.maxTravelFee,
            bounds.minDiagnosticFee,
            bounds.maxDiagnosticFee
        );

        const category =
            await this.categoryRepository.update(updatedCategory);

        if (!category) {
            throw new Error("Failed to update category");
        }

        return category;
    }
}