import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { ICategoryRepository, PublicCategoryItem } from "../../domain/repositories/ICategoryRepository";

/**
 * Fetches active service categories enriched with active provider (expert) counts for the customer homepage.
 */
export class GetPublicCategoriesUsecase implements IUsecase<void, PublicCategoryItem[]> {
    constructor(private readonly categoryRepository: ICategoryRepository) {}

    async execute(): Promise<PublicCategoryItem[]> {
        return this.categoryRepository.findActivePublicCategories();
    }
}
