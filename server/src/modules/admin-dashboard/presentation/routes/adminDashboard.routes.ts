import { Router } from "express";
import { AdminAuthMiddleware } from "../../../auth/presentation/middlewares/AdminAuthMiddleware";
import { AdminDashboardController } from "../controllers/AdminDashboardController";

export const createAdminDashboardRoutes = (
    controller: AdminDashboardController,
    adminAuthMiddleware: AdminAuthMiddleware
): Router => {
    const router = Router();

    router.use(adminAuthMiddleware.execute);
    router.get("/dashboard", controller.getDashboard);

    return router;
};
