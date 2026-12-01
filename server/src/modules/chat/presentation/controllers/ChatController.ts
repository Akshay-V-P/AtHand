import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { CreateChatUploadUrlUseCase } from "../../application/usecases/CreateChatUploadUrlUseCase";
import { GetConversationMessagesUseCase } from "../../application/usecases/GetConversationMessagesUseCase";
import { GetOrCreateConversationUseCase } from "../../application/usecases/GetOrCreateConversationUseCase";
import { GetUserConversationsUseCase } from "../../application/usecases/GetUserConversationsUseCase";
import { MarkConversationReadUseCase } from "../../application/usecases/MarkConversationReadUseCase";
import { SendMessageUseCase } from "../../application/usecases/SendMessageUseCase";
import { ChatContextType } from "../../domain/enums/ChatContextType";

export class ChatController {
    constructor(
        private readonly getOrCreateConversationUseCase: GetOrCreateConversationUseCase,
        private readonly getUserConversationsUseCase: GetUserConversationsUseCase,
        private readonly getConversationMessagesUseCase: GetConversationMessagesUseCase,
        private readonly sendMessageUseCase: SendMessageUseCase,
        private readonly markConversationReadUseCase: MarkConversationReadUseCase,
        private readonly createChatUploadUrlUseCase: CreateChatUploadUrlUseCase
    ) {}

    private parseRoles(rawRole: unknown): UserRole[] {
        if (Array.isArray(rawRole)) {
            return rawRole.filter((r): r is UserRole =>
                Object.values(UserRole).includes(r as UserRole)
            );
        }
        if (typeof rawRole === "string") {
            return Object.values(UserRole).includes(rawRole as UserRole)
                ? [rawRole as UserRole]
                : [];
        }
        return [];
    }

    private parseContextType(raw: string): ChatContextType {
        const normalized = String(raw || "").trim().toUpperCase();
        if (!Object.values(ChatContextType).includes(normalized as ChatContextType)) {
            throw new AppError("Invalid chat context type", HttpStatus.BAD_REQUEST);
        }
        return normalized as ChatContextType;
    }

    getOrCreateByContext = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const contextType = this.parseContextType(String(req.params.contextType));
            const contextId = String(req.params.contextId || "").trim();
            if (!contextId) {
                throw new AppError("Context ID is required", HttpStatus.BAD_REQUEST);
            }

            const conversation = await this.getOrCreateConversationUseCase.execute({
                contextType,
                contextId,
                userId,
                roles: this.parseRoles(req.user?.role),
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Conversation retrieved successfully",
                conversation
            );
        } catch (error) {
            next(error);
        }
    };

    getUserConversations = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const rawContextType = req.query.contextType
                ? String(req.query.contextType)
                : undefined;
            const contextType = rawContextType
                ? this.parseContextType(rawContextType)
                : undefined;

            const page = req.query.page
                ? parseInt(String(req.query.page), 10)
                : undefined;
            const limit = req.query.limit
                ? parseInt(String(req.query.limit), 10)
                : undefined;

            const result = await this.getUserConversationsUseCase.execute({
                userId,
                contextType,
                page,
                limit,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Conversations retrieved successfully",
                result
            );
        } catch (error) {
            next(error);
        }
    };

    getMessages = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const conversationId = String(req.params.conversationId || "").trim();
            const before = req.query.before ? String(req.query.before) : undefined;
            const limit = req.query.limit
                ? parseInt(String(req.query.limit), 10)
                : undefined;

            const result = await this.getConversationMessagesUseCase.execute({
                conversationId,
                userId,
                before,
                limit,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Messages retrieved successfully",
                result
            );
        } catch (error) {
            next(error);
        }
    };

    sendMessage = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const conversationId = String(req.params.conversationId || "").trim();
            const message = await this.sendMessageUseCase.execute({
                conversationId,
                senderId: userId,
                roles: this.parseRoles(req.user?.role),
                messageType: req.body.messageType,
                content: req.body.content,
                attachments: req.body.attachments,
                clientMessageId: req.body.clientMessageId,
            });

            ResponseHandler.success(
                res,
                HttpStatus.CREATED,
                "Message sent successfully",
                message
            );
        } catch (error) {
            next(error);
        }
    };

    markAsRead = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const conversationId = String(req.params.conversationId || "").trim();
            const result = await this.markConversationReadUseCase.execute({
                conversationId,
                userId,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Conversation marked as read",
                result
            );
        } catch (error) {
            next(error);
        }
    };

    createUploadUrl = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const data = await this.createChatUploadUrlUseCase.execute({
                fileName: req.body.fileName,
                fileType: req.body.fileType,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Chat attachment upload URL generated successfully",
                data
            );
        } catch (error) {
            next(error);
        }
    };
}
