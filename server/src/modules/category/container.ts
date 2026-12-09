import { CategoryRepository } from "./infrastructure/database/repositories/CategroryRepository";
import { GetActiveCategoriesDropdownUsecase } from "./application/usecases/GetActiveCategoriesDropdownUsecase";
import { GetPublicCategoriesUsecase } from "./application/usecases/GetPublicCategoriesUsecase";
import { GetAllCategoryController } from "./presentation/controllers/GetAllCategoryController";
import { GetPublicCategoriesController } from "./presentation/controllers/GetPublicCategoriesController";
import { createCategoryRoutes } from "./presentation/routes/category.routes";


const categoryRepository = new CategoryRepository();

const getActiveCategoriesDropdownUsecase = new GetActiveCategoriesDropdownUsecase(categoryRepository);
const getPublicCategoriesUsecase = new GetPublicCategoriesUsecase(categoryRepository);

const getAllCategoryController = new GetAllCategoryController(getActiveCategoriesDropdownUsecase);
const getPublicCategoriesController = new GetPublicCategoriesController(getPublicCategoriesUsecase);

const categoryControllers = {
    getAllCategoryController,
    getPublicCategoriesController,
};

export type CategoryControllerType = typeof categoryControllers;

export { categoryRepository };
export const categoryRoutes = createCategoryRoutes(categoryControllers);
