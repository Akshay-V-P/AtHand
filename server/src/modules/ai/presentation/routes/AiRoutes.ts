import { Router } from "express";
import { AiControllerType } from "../../container";
import { RequestHandler } from "express";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";

export const createTroubleshootingRoutes = (
    controllers: AiControllerType,
    userAuthMiddleware: AuthMiddleware
) => {
    const router = Router();

    router.use(userAuthMiddleware.execute)

    router.post(
        "/troubleshooting/messages",
        controllers.troubleshootingController.handle.bind(
            controllers.troubleshootingController
        )
    );

    return router;
};