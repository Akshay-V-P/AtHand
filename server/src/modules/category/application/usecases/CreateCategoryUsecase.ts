import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { Category } from "../../domain/entities/Category";
import { CategoryStatus } from "../../domain/enums/CategoryStatus";
import { ICategoryRepository } from "../../domain/repositories/ICategoryRepository";
import { CreateCategoryDTO } from "../dtos/CreateCategoryDTO";

export const validateCategoryPricingBounds = (input: {
    minTravelFee?: number;
    maxTravelFee?: number;
    minDiagnosticFee?: number;
    maxDiagnosticFee?: number;
}) => {
    const minTravelFee = input.minTravelFee !== undefined ? Number(input.minTravelFee) : 0;
    const maxTravelFee = input.maxTravelFee !== undefined ? Number(input.maxTravelFee) : 5000;
    const minDiagnosticFee = input.minDiagnosticFee !== undefined ? Number(input.minDiagnosticFee) : 0;
    const maxDiagnosticFee = input.maxDiagnosticFee !== undefined ? Number(input.maxDiagnosticFee) : 5000;

    const values = [
        { label: "Minimum travel fee", val: minTravelFee },
        { label: "Maximum travel fee", val: maxTravelFee },
        { label: "Minimum diagnostic fee", val: minDiagnosticFee },
        { label: "Maximum diagnostic fee", val: maxDiagnosticFee },
    ];

    for (const item of values) {
        if (typeof item.val !== "number" || isNaN(item.val) || !isFinite(item.val) || item.val < 0) {
            throw new BadRequestError(`${item.label} must be a non-negative number`);
        }
    }

    if (minTravelFee > maxTravelFee) {
        throw new BadRequestError("Minimum travel fee cannot exceed maximum travel fee");
    }

    if (minDiagnosticFee > maxDiagnosticFee) {
        throw new BadRequestError("Minimum diagnostic fee cannot exceed maximum diagnostic fee");
    }

    return {
        minTravelFee,
        maxTravelFee,
        minDiagnosticFee,
        maxDiagnosticFee,
    };
};

export class CreateCategoryUsecase implements IUsecase<CreateCategoryDTO, Category> {

    constructor(
        private readonly categoryRepository: ICategoryRepository
    ) {}

    async execute(data: CreateCategoryDTO): Promise<Category> {

        const existingCategory =
            await this.categoryRepository.findBySlug(data.slug);

        if (existingCategory) {
            throw new BadRequestError("Category with this slug already exists");
        }

        const bounds = validateCategoryPricingBounds(data);

        const category = new Category(
            data.name,
            data.description,
            data.commissionPercentage,
            data.slug,
            data.icon,
            CategoryStatus.ACTIVE,
            undefined,
            bounds.minTravelFee,
            bounds.maxTravelFee,
            bounds.minDiagnosticFee,
            bounds.maxDiagnosticFee
        );

        return await this.categoryRepository.create(category);
    }
}