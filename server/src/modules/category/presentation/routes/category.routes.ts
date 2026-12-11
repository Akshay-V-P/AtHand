import { Router } from "express";
import { CategoryController } from "../controllers/CategoryController";
import { CATEGORY_ROUTES } from "../constants/CATEGORY_ROUTES";

export const createCategoryRoutes = (controller: CategoryController): Router => {
    const router = Router();

    router.get(
        CATEGORY_ROUTES.ACTIVE_DROPDOWN,
        controller.getAllActiveDropdown
    );

    router.get(
        CATEGORY_ROUTES.PUBLIC,
        controller.getPublicCategories
    );

    return router;
}
