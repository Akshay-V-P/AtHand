import { Router } from "express";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { ActiveProviderMiddleware } from "../../../auth/presentation/middlewares/ActiveProviderMiddleware";
import { ServiceRequestController } from "../controllers/ServiceRequestController";

export const createServiceRequestRoutes = (
    controller: ServiceRequestController,
    authMiddleware: AuthMiddleware,
    activeProviderMiddleware: ActiveProviderMiddleware
) => {
    const router = Router();

    router.use(authMiddleware.execute);

    router.get('/nearby', activeProviderMiddleware.execute, controller.getNearby);
    router.post('/', controller.create);
    router.get('/', controller.list);
    router.get('/:id', controller.get);
    router.patch('/:id', controller.update);
    router.patch('/:id/cancel', controller.cancel);

    return router;
};
