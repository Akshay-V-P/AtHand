import { Router } from "express";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { ActiveProviderMiddleware } from "../../../auth/presentation/middlewares/ActiveProviderMiddleware";
import { ProviderController } from "../controllers/ProviderController";

export const createProviderRoutes = (
    controller: ProviderController,
    authMiddleware: AuthMiddleware,
    activeProviderMiddleware: ActiveProviderMiddleware
): Router => {
    const router = Router();

    router.get('/dashboard', authMiddleware.execute, activeProviderMiddleware.execute, controller.getProviderDashboard);
    router.get('/', controller.fetchPublicProviders);
    router.get('/:id', controller.getPublicProviderProfile);

    return router;
}
