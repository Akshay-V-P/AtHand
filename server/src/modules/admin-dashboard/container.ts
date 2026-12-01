import { adminAuthMiddleware } from "../auth/container";
import { GetAdminDashboardUseCase } from "./application/usecases/GetAdminDashboardUseCase";
import { fetchAdminDashboard } from "./infrastructure/database/queries/adminDashboardQuery";
import { GetAdminDashboardController } from "./presentation/controllers/GetAdminDashboardController";
import { createAdminDashboardRoutes } from "./presentation/routes/adminDashboard.routes";

const getAdminDashboardUseCase = new GetAdminDashboardUseCase(fetchAdminDashboard);
const getAdminDashboardController = new GetAdminDashboardController(
    getAdminDashboardUseCase
);

const controllers = {
    getAdminDashboardController,
};

export type AdminDashboardControllerType = typeof controllers;
export const adminDashboardRoutes = createAdminDashboardRoutes(
    controllers,
    adminAuthMiddleware
);
