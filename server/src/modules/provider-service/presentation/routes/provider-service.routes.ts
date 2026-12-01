import { Router } from "express";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { ProviderServiceControllerType } from "../../container";
import { PROVIDER_SERVICE_ROUTES } from "../constants/PROVIDER_SERVICE_ROUTES";

export const createProviderServiceRoutes = (
    controllers: ProviderServiceControllerType,
    authMiddleware: AuthMiddleware
) => {
    const router = Router();
    const {
        createController,
        getByIdController,
        getAllController,
        getCatalogAnalyticsController,
        updateController,
        getUploadUrlController,
        getNearbyServicesController,
        getPopularServicesController,
    } = controllers;

    // Public Routes
    router.get('/public/nearby', getNearbyServicesController.getNearby);
    router.get('/public/popular', getPopularServicesController.getPopular);

    // Protected / Provider Routes
    router.get('/analytics', authMiddleware.execute, getCatalogAnalyticsController.handle);
    router.post(PROVIDER_SERVICE_ROUTES.ROOT, createController.create);
    router.get(PROVIDER_SERVICE_ROUTES.ROOT, getAllController.getAll);
    router.get(PROVIDER_SERVICE_ROUTES.BY_ID, getByIdController.getById);
    router.put(PROVIDER_SERVICE_ROUTES.BY_ID, updateController.update);
    router.post('/upload-url', getUploadUrlController.create);

    return router;
};
