import { Router } from "express";
import { validate } from "../../../../shared/middleware/ValidationMiddleware";
import { AdminAuthMiddleware } from "../../../auth/presentation/middlewares/AdminAuthMiddleware";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { TicketController } from "../controllers/TicketController";
import {
    assignTicketSchema,
    createTicketSchema,
    internalNoteSchema,
    logPhoneCallSchema,
    requestCallbackSchema,
    ticketUploadUrlSchema,
    toggleMediationSchema,
    updateTicketPrioritySchema,
    updateTicketStatusSchema,
} from "../validators/ticket.schema";

export const createTicketRoutes = (
    controller: TicketController,
    authMiddleware: AuthMiddleware,
    adminAuthMiddleware: AdminAuthMiddleware
): Router => {
    const router = Router();

    const adminRouter = Router();
    adminRouter.use(adminAuthMiddleware.execute);
    adminRouter.get("/agents", controller.getAdminAgents);
    adminRouter.get("/", controller.getAdminTickets);
    adminRouter.get("/:id", controller.getAdminTicketById);
    adminRouter.patch(
        "/:id/assign",
        validate(assignTicketSchema),
        controller.assignTicket
    );
    adminRouter.patch(
        "/:id/status",
        validate(updateTicketStatusSchema),
        controller.updateTicketStatusByAdmin
    );
    adminRouter.patch(
        "/:id/priority",
        validate(updateTicketPrioritySchema),
        controller.updateTicketPriority
    );
    adminRouter.post(
        "/:id/internal-notes",
        validate(internalNoteSchema),
        controller.addInternalNote
    );
    adminRouter.patch(
        "/:id/mediation",
        validate(toggleMediationSchema),
        controller.toggleMediation
    );
    adminRouter.post(
        "/:id/calls/log",
        validate(logPhoneCallSchema),
        controller.logPhoneCall
    );
    adminRouter.get("/:id/calls", controller.getAdminCallLogs);

    router.use("/admin", adminRouter);

    router.use(authMiddleware.execute);
    router.get("/linkable-resources", controller.getLinkableResources);
    router.post(
        "/upload-url",
        validate(ticketUploadUrlSchema),
        controller.createUploadUrl
    );
    router.post("/", validate(createTicketSchema), controller.createTicket);
    router.get("/my", controller.getMyTickets);
    router.get("/:id", controller.getTicketById);
    router.patch(
        "/:id/status",
        validate(updateTicketStatusSchema),
        controller.updateTicketStatusByUser
    );
    router.post(
        "/:id/calls/callback",
        validate(requestCallbackSchema),
        controller.requestCallback
    );
    router.get("/:id/calls", controller.getCallLogs);

    return router;
};
