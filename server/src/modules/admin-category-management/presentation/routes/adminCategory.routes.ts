import { Router } from "express"
import { AdminCategoryController } from "../controllers/AdminCategoryController"
import { AdminAuthMiddleware } from "../../../auth/presentation/middlewares/AdminAuthMiddleware"
import { CATEGORY_ROUTS } from "../constants/CATEGORY_ROUTES"

export const createAdminCategoryRoutes = (
    controller: AdminCategoryController,
    adminAuthMiddleware: AdminAuthMiddleware
): Router => {
    const router = Router()

    router.use(adminAuthMiddleware.execute)

    router.route(CATEGORY_ROUTS.CATEGORY)
        .put(controller.createCategory)
        .get(controller.getAllCategories)

    router.route(CATEGORY_ROUTS.GET_CATEGORY)
        .get(controller.getCategory)
        .patch(controller.updateCategory)

    router.patch(CATEGORY_ROUTS.BLOCK_STATUS, controller.blockCategory)
    router.patch(CATEGORY_ROUTS.UNBLOCK_STATUS, controller.unblockCategory)

    return router
}