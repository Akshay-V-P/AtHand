import { Router } from "express";
import { validate } from "../../../../shared/middleware/ValidationMiddleware";
import { AdminProviderManagementController } from "../controllers/AdminProviderManagementController";
import { AdminAuthMiddleware } from "../../../auth/presentation/middlewares/AdminAuthMiddleware";
import { ROUTES } from "../constants/ROUTES";
import {
    adminUpdateProviderServiceSchema,
    blockProviderServiceSchema,
} from "../validators/providerServiceAdmin.schema";

export const createAdminProviderManageRoutes = (
    controller: AdminProviderManagementController,
    adminAuthMiddleware: AdminAuthMiddleware
): Router => {
    const router = Router();

    router.use(adminAuthMiddleware.execute);

    router.get(ROUTES.GET_PROVIDERS, controller.fetchProviders);
    router.route(ROUTES.PROVIDER)
        .get(controller.getProvider)
        .patch(controller.updateProvider);
    router.get(ROUTES.GET_DOCUMENTS, controller.getDocuments);
    router.patch(ROUTES.GET_DOCUMENT, controller.updateDocument);
    router.patch(ROUTES.UPDATE_PROVIDER_STATUS, controller.updateProviderStatus);

    router.get(ROUTES.PROVIDER_SERVICES, controller.getServices);
    router.get(ROUTES.PROVIDER_METRICS, controller.getMetrics);
    router.patch(
        ROUTES.PROVIDER_SERVICE_BY_ID,
        validate(adminUpdateProviderServiceSchema),
        controller.updateService
    );
    router.patch(
        ROUTES.BLOCK_PROVIDER_SERVICE,
        validate(blockProviderServiceSchema),
        controller.blockService
    );
    router.patch(
        ROUTES.UNBLOCK_PROVIDER_SERVICE,
        controller.unblockService
    );

    return router;
};
