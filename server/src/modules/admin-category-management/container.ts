import { BlockCategoryUsecase } from "../category/application/usecases/BlockCategoryUsecase";
import { CreateCategoryUsecase } from "../category/application/usecases/CreateCategoryUsecase";
import { GetCategoryUsecase } from "../category/application/usecases/GetCategoryUsecase";
import { UnblockCategoryUsecase } from "../category/application/usecases/UnblockCategoryUsecase";
import { UpdateCategoryUsecase } from "../category/application/usecases/UpdateCategoryUsecase";
import { CategoryMangementRepository } from "../category/infrastructure/database/repositories/CategoryMangementRepository";
import { CategoryRepository } from "../category/infrastructure/database/repositories/CategroryRepository";
import { GetAllCategoriesUsecase } from "./application/usecases/GetAllCategoriesUsecase";
import { AdminCategoryController } from "./presentation/controllers/AdminCategoryController";
import { createAdminCategoryRoutes } from "./presentation/routes/adminCategory.routes";
import { adminAuthMiddleware } from "../auth/container";

import { ProviderServiceRepository } from "../provider-service/infrastructure/database/repositories/ProviderServiceRepository";

const categoryRepository = new CategoryRepository();
const categoryMangementRepository = new CategoryMangementRepository();
const providerServiceRepository = new ProviderServiceRepository();

const createCategoryUsecase = new CreateCategoryUsecase(categoryRepository)
const getCategoryUsecase = new GetCategoryUsecase(categoryRepository)
const updateCategoryUsecase = new UpdateCategoryUsecase(categoryRepository)
const getAllCategoriesUsecase = new GetAllCategoriesUsecase(categoryMangementRepository, providerServiceRepository)
const blockCategoryUsecase = new BlockCategoryUsecase(categoryRepository)
const unblockCategoryUsecase = new UnblockCategoryUsecase(categoryRepository)

const adminCategoryController = new AdminCategoryController(
    createCategoryUsecase,
    getCategoryUsecase,
    updateCategoryUsecase,
    getAllCategoriesUsecase,
    blockCategoryUsecase,
    unblockCategoryUsecase
)

export const categoryAdminRoutes = createAdminCategoryRoutes(adminCategoryController, adminAuthMiddleware)