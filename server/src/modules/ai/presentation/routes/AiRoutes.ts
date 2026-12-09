import { Router } from "express";
import { AiControllerType } from "../../container";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { validate } from "../../../../shared/middleware/ValidationMiddleware";
import {
    sendTroubleshootingMessageSchema,
    submitTroubleshootingServiceRequestSchema,
    updateTroubleshootingDraftSchema,
} from "../validators/troubleshooting.schema";

export const createTroubleshootingRoutes = (
    controllers: AiControllerType,
    userAuthMiddleware: AuthMiddleware
) => {
    const router = Router();

    router.use(userAuthMiddleware.execute);

    router.post(
        "/troubleshooting/messages",
        validate(sendTroubleshootingMessageSchema),
        controllers.troubleshootingController.handle.bind(
            controllers.troubleshootingController
        )
    );

    router.get(
        "/troubleshooting/conversations",
        controllers.conversationController.list
    );

    router.get(
        "/troubleshooting/conversations/:sessionId",
        controllers.conversationController.getBySessionId
    );

    router.patch(
        "/troubleshooting/conversations/:sessionId/draft",
        validate(updateTroubleshootingDraftSchema),
        controllers.conversationController.updateDraft
    );

    router.post(
        "/troubleshooting/conversations/:sessionId/service-request",
        validate(submitTroubleshootingServiceRequestSchema),
        controllers.conversationController.submitServiceRequest
    );

    return router;
};
