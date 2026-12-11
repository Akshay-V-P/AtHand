import { Router } from "express";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { ActiveProviderMiddleware } from "../../../auth/presentation/middlewares/ActiveProviderMiddleware";
import { ProviderServiceController } from "../controllers/ProviderServiceController";
import { PROVIDER_SERVICE_ROUTES } from "../constants/PROVIDER_SERVICE_ROUTES";

export const createProviderServiceRoutes = (
    controller: ProviderServiceController,
    authMiddleware: AuthMiddleware,
    activeProviderMiddleware: ActiveProviderMiddleware
) => {
    const router = Router();

    // Public Routes
    router.get('/public/nearby', controller.getNearby);
    router.get('/public/popular', controller.getPopular);

    // Protected / Active Provider Routes
    router.get('/analytics', authMiddleware.execute, activeProviderMiddleware.execute, controller.getCatalogAnalytics);
    router.post(PROVIDER_SERVICE_ROUTES.ROOT, authMiddleware.execute, activeProviderMiddleware.execute, controller.create);
    router.get(PROVIDER_SERVICE_ROUTES.ROOT, authMiddleware.execute, activeProviderMiddleware.execute, controller.getAll);
    router.get(PROVIDER_SERVICE_ROUTES.BY_ID, authMiddleware.execute, activeProviderMiddleware.execute, controller.getById);
    router.put(PROVIDER_SERVICE_ROUTES.BY_ID, authMiddleware.execute, activeProviderMiddleware.execute, controller.update);
    router.post('/upload-url', authMiddleware.execute, activeProviderMiddleware.execute, controller.createUploadUrl);

    return router;
};
