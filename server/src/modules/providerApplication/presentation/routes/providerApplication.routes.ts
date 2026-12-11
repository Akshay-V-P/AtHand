import { Router } from "express";
import { PROV_APP_ROUTES } from "../constants/routeConstants";
import { ProvAppMiddlewares } from "../../container";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { ProviderApplicationController } from "../controllers/ProviderApplicationController";

export function createProviderApplicationRoute(
    controller: ProviderApplicationController,
    middlewares: ProvAppMiddlewares,
    authMiddleware: AuthMiddleware
): Router {
    const router = Router()

    router.post(PROV_APP_ROUTES.CREATE_PROVIDER, middlewares.validateCreateProvider, controller.createProvider)
    router.post(PROV_APP_ROUTES.UPLOAD_DOCUMENT, middlewares.validateuploadDocument, controller.uploadDocument)
    router.patch(PROV_APP_ROUTES.UPDATE_PROVIDER_DRAFT, middlewares.validateUploadProviderDraft, controller.uploadDraft)
    router.post(PROV_APP_ROUTES.PRESIGNED_URL, controller.createUploadUrl)
    router.post(PROV_APP_ROUTES.GET_DRAFT, controller.getProviderDraft)
    router.get(PROV_APP_ROUTES.GET_PROVIDER, controller.getProvider)
    router.get(PROV_APP_ROUTES.GET_CATEGORIES, controller.getAllCategories)
    router.post(PROV_APP_ROUTES.GET_DISPLAY_URL, controller.getDisplayUrl)
    router.patch(PROV_APP_ROUTES.UPDATE_PROVIDER, authMiddleware.execute, controller.updateProvider)

    return router
}
