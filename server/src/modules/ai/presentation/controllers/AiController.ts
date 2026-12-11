import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import type { GetTroubleshootingConversationUsecase } from "../../application/usecases/GetTroubleshootingConversationUsecase";
import type { ListTroubleshootingConversationsUsecase } from "../../application/usecases/ListTroubleshootingConversationsUsecase";
import type { ProcessTroubleshootingMessageUsecase } from "../../application/usecases/ProcessTroubleshootingMessageUsecase";
import type { SubmitTroubleshootingServiceRequestUsecase } from "../../application/usecases/SubmitTroubleshootingServiceRequestUsecase";
import type { UpdateTroubleshootingDraftUsecase } from "../../application/usecases/UpdateTroubleshootingDraftUsecase";

export class AiController {
    constructor(
        private readonly processTroubleshootingMessageUsecase: ProcessTroubleshootingMessageUsecase,
        private readonly listConversationsUsecase: ListTroubleshootingConversationsUsecase,
        private readonly getConversationUsecase: GetTroubleshootingConversationUsecase,
        private readonly updateDraftUsecase: UpdateTroubleshootingDraftUsecase,
        private readonly submitServiceRequestUsecase: SubmitTroubleshootingServiceRequestUsecase
    ) {}

    sendMessage = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(
                    res,
                    HttpStatus.UNAUTHORIZED,
                    "User not authenticated"
                );
                return;
            }

            const { message, sessionId } = req.body;

            const result = await this.processTroubleshootingMessageUsecase.execute({
                userId,
                message,
                sessionId,
            });

            res.status(200).json({
                success: true,
                data: result,
            });
        } catch (error) {
            next(error);
        }
    };

    listConversations = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(
                    res,
                    HttpStatus.UNAUTHORIZED,
                    "User not authenticated"
                );
                return;
            }

            const conversations = await this.listConversationsUsecase.execute(userId);
            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Troubleshooting conversations retrieved successfully",
                conversations
            );
        } catch (error) {
            next(error);
        }
    };

    getConversationBySessionId = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(
                    res,
                    HttpStatus.UNAUTHORIZED,
                    "User not authenticated"
                );
                return;
            }

            const sessionId = String(req.params.sessionId || "").trim();
            if (!sessionId) {
                throw new BadRequestError("Session ID is required");
            }

            const conversation = await this.getConversationUsecase.execute(
                sessionId,
                userId
            );

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Troubleshooting conversation retrieved successfully",
                conversation
            );
        } catch (error) {
            next(error);
        }
    };

    updateDraft = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(
                    res,
                    HttpStatus.UNAUTHORIZED,
                    "User not authenticated"
                );
                return;
            }

            const sessionId = String(req.params.sessionId || "").trim();
            if (!sessionId) {
                throw new BadRequestError("Session ID is required");
            }

            const updated = await this.updateDraftUsecase.execute({
                userId,
                sessionId,
                draft: req.body.draft,
                formState: req.body.formState,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Troubleshooting draft saved successfully",
                updated
            );
        } catch (error) {
            next(error);
        }
    };

    submitServiceRequest = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(
                    res,
                    HttpStatus.UNAUTHORIZED,
                    "User not authenticated"
                );
                return;
            }

            const paramSessionId = String(req.params.sessionId || "").trim();
            const bodySessionId = req.body.sessionId
                ? String(req.body.sessionId).trim()
                : "";

            if (paramSessionId && bodySessionId && paramSessionId !== bodySessionId) {
                throw new BadRequestError("Session ID mismatch");
            }

            const sessionId = paramSessionId || bodySessionId;
            if (!sessionId) {
                throw new BadRequestError("Session ID is required");
            }

            const result = await this.submitServiceRequestUsecase.execute({
                userId,
                sessionId,
                title: req.body.title,
                description: req.body.description,
                categoryId: req.body.categoryId,
                productBrand: req.body.productBrand,
                productModel: req.body.productModel,
                address: req.body.address,
                urgency: req.body.urgency,
                serviceMode: req.body.serviceMode,
                preferredDate: req.body.preferredDate,
                preferredTimeSlot: req.body.preferredTimeSlot,
                media: req.body.media,
                selectedAddressId: req.body.selectedAddressId,
            });

            ResponseHandler.success(
                res,
                HttpStatus.CREATED,
                "Service request submitted successfully from AI troubleshooting draft",
                result
            );
        } catch (error) {
            next(error);
        }
    };
}
