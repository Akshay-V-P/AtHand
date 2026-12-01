import { Router } from "express";
import { validate } from "../../../../shared/middleware/ValidationMiddleware";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { ChatController } from "../controllers/ChatController";
import {
    chatUploadUrlSchema,
    sendMessageSchema,
} from "../validators/chat.schema";

export const createChatRoutes = (
    controller: ChatController,
    authMiddleware: AuthMiddleware
): Router => {
    const router = Router();

    router.use(authMiddleware.execute);

    router.get("/context/:contextType/:contextId", controller.getOrCreateByContext);
    router.get("/conversations", controller.getUserConversations);
    router.get("/conversations/:conversationId/messages", controller.getMessages);
    router.post(
        "/conversations/:conversationId/messages",
        validate(sendMessageSchema),
        controller.sendMessage
    );
    router.patch("/conversations/:conversationId/read", controller.markAsRead);
    router.post(
        "/upload-url",
        validate(chatUploadUrlSchema),
        controller.createUploadUrl
    );

    return router;
};
