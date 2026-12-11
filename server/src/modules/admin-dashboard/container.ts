import { adminAuthMiddleware } from "../auth/container";
import { GetAdminDashboardUseCase } from "./application/usecases/GetAdminDashboardUseCase";
import { fetchAdminDashboard } from "./infrastructure/database/queries/adminDashboardQuery";
import { AdminDashboardController } from "./presentation/controllers/AdminDashboardController";
import { createAdminDashboardRoutes } from "./presentation/routes/adminDashboard.routes";

const getAdminDashboardUseCase = new GetAdminDashboardUseCase(fetchAdminDashboard);
const adminDashboardController = new AdminDashboardController(
    getAdminDashboardUseCase
);

export const adminDashboardRoutes = createAdminDashboardRoutes(
    adminDashboardController,
    adminAuthMiddleware
);
