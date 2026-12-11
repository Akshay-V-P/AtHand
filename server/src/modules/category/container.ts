import { CategoryRepository } from "./infrastructure/database/repositories/CategroryRepository";
import { GetActiveCategoriesDropdownUsecase } from "./application/usecases/GetActiveCategoriesDropdownUsecase";
import { GetPublicCategoriesUsecase } from "./application/usecases/GetPublicCategoriesUsecase";
import { CategoryController } from "./presentation/controllers/CategoryController";
import { createCategoryRoutes } from "./presentation/routes/category.routes";

const categoryRepository = new CategoryRepository();

const getActiveCategoriesDropdownUsecase = new GetActiveCategoriesDropdownUsecase(categoryRepository);
const getPublicCategoriesUsecase = new GetPublicCategoriesUsecase(categoryRepository);

const categoryController = new CategoryController(
    getActiveCategoriesDropdownUsecase,
    getPublicCategoriesUsecase
);

export { categoryRepository };
export const categoryRoutes = createCategoryRoutes(categoryController);
