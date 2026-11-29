import { Router } from "express";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { ProviderControllerType } from "../../container";

export const createProviderRoutes = (
    controllers: ProviderControllerType,
    authMiddleware: AuthMiddleware
): Router => {
    const router = Router();

    router.get('/dashboard', authMiddleware.execute, controllers.getProviderDashboardController.handler);
    router.get('/', controllers.fetchPublicProvidersController.handler);
    router.get('/:id', controllers.getPublicProviderProfileController.handler);

    return router;
}
