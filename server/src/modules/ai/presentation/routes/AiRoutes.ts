import { Router } from "express";
import { AiController } from "../controllers/AiController";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { validate } from "../../../../shared/middleware/ValidationMiddleware";
import {
    sendTroubleshootingMessageSchema,
    submitTroubleshootingServiceRequestSchema,
    updateTroubleshootingDraftSchema,
} from "../validators/troubleshooting.schema";

export const createTroubleshootingRoutes = (
    controller: AiController,
    userAuthMiddleware: AuthMiddleware
) => {
    const router = Router();

    router.use(userAuthMiddleware.execute);

    router.post(
        "/troubleshooting/messages",
        validate(sendTroubleshootingMessageSchema),
        controller.sendMessage
    );

    router.get(
        "/troubleshooting/conversations",
        controller.listConversations
    );

    router.get(
        "/troubleshooting/conversations/:sessionId",
        controller.getConversationBySessionId
    );

    router.patch(
        "/troubleshooting/conversations/:sessionId/draft",
        validate(updateTroubleshootingDraftSchema),
        controller.updateDraft
    );

    router.post(
        "/troubleshooting/conversations/:sessionId/service-request",
        validate(submitTroubleshootingServiceRequestSchema),
        controller.submitServiceRequest
    );

    return router;
};
