import { Router } from "express";
import { AdminUserManagementController } from "../controllers/AdminUserManagementController";
import { AdminAuthMiddleware } from "../../../auth/presentation/middlewares/AdminAuthMiddleware";
import { USER_MANG_ROUTES } from "../constants/USER_MANG_ROUTES";

export const createAdminUserManagementRoute = (
    controller: AdminUserManagementController,
    adminAuthMiddleware: AdminAuthMiddleware
): Router => {
    const router = Router()

    router.use(adminAuthMiddleware.execute)

    router.get(USER_MANG_ROUTES.USERS, controller.fetchUsers)

    router.get(USER_MANG_ROUTES.USER, controller.getUser)
    router.patch(USER_MANG_ROUTES.USER, controller.updateUser)

    router.patch(USER_MANG_ROUTES.BLOCK_USER, controller.blockUser)
    router.patch(USER_MANG_ROUTES.UNBLOCK_USER, controller.unblockUser)

    return router
}