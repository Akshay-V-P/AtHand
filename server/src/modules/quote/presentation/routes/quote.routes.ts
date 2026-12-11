import { Router } from "express";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { ActiveProviderMiddleware } from "../../../auth/presentation/middlewares/ActiveProviderMiddleware";
import { QuoteController } from "../controllers/QuoteController";

export const createQuoteRoutes = (
    controller: QuoteController,
    authMiddleware: AuthMiddleware,
    activeProviderMiddleware: ActiveProviderMiddleware
): Router => {
    const router = Router();

    router.use(authMiddleware.execute);

    router.post('/', activeProviderMiddleware.execute, controller.create);
    router.get('/provider/:providerId', activeProviderMiddleware.execute, controller.getByProviderId);
    router.get('/request/:requestId', controller.getByRequestId);
    router.get('/:id', controller.getById);
    router.put('/:id', activeProviderMiddleware.execute, controller.edit);

    return router;
};
