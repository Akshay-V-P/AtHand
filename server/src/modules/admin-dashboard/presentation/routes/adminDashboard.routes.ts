import { Router } from "express";
import { AdminAuthMiddleware } from "../../../auth/presentation/middlewares/AdminAuthMiddleware";
import { AdminDashboardControllerType } from "../../container";

export const createAdminDashboardRoutes = (
    controllers: AdminDashboardControllerType,
    adminAuthMiddleware: AdminAuthMiddleware
): Router => {
    const router = Router();

    router.use(adminAuthMiddleware.execute);
    router.get("/dashboard", controllers.getAdminDashboardController.handle);

    return router;
};
