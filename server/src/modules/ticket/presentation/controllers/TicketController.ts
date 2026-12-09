import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { AddTicketInternalNoteUseCase } from "../../application/usecases/AddTicketInternalNoteUseCase";
import { AssignTicketUseCase } from "../../application/usecases/AssignTicketUseCase";
import { CreateTicketUploadUrlUseCase } from "../../application/usecases/CreateTicketUploadUrlUseCase";
import { CreateTicketUseCase } from "../../application/usecases/CreateTicketUseCase";
import { GetAdminAgentsUseCase } from "../../application/usecases/GetAdminAgentsUseCase";
import { GetAdminTicketsUseCase } from "../../application/usecases/GetAdminTicketsUseCase";
import { GetLinkableResourcesUseCase } from "../../application/usecases/GetLinkableResourcesUseCase";
import { GetMyTicketsUseCase } from "../../application/usecases/GetMyTicketsUseCase";
import { GetTicketByIdUseCase } from "../../application/usecases/GetTicketByIdUseCase";
import { GetTicketCallLogsUseCase } from "../../application/usecases/GetTicketCallLogsUseCase";
import { LogPhoneCallUseCase } from "../../application/usecases/LogPhoneCallUseCase";
import { RequestCallbackUseCase } from "../../application/usecases/RequestCallbackUseCase";
import { ToggleCounterpartyMediationUseCase } from "../../application/usecases/ToggleCounterpartyMediationUseCase";
import { UpdateTicketPriorityUseCase } from "../../application/usecases/UpdateTicketPriorityUseCase";
import { UpdateTicketStatusUseCase } from "../../application/usecases/UpdateTicketStatusUseCase";
import { TicketCategory } from "../../domain/enums/TicketCategory";
import { TicketPriority } from "../../domain/enums/TicketPriority";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { TicketStatus } from "../../domain/enums/TicketStatus";

export class TicketController {
    constructor(
        private readonly createTicketUseCase: CreateTicketUseCase,
        private readonly getMyTicketsUseCase: GetMyTicketsUseCase,
        private readonly getTicketByIdUseCase: GetTicketByIdUseCase,
        private readonly getLinkableResourcesUseCase: GetLinkableResourcesUseCase,
        private readonly getAdminTicketsUseCase: GetAdminTicketsUseCase,
        private readonly getAdminAgentsUseCase: GetAdminAgentsUseCase,
        private readonly assignTicketUseCase: AssignTicketUseCase,
        private readonly updateTicketStatusUseCase: UpdateTicketStatusUseCase,
        private readonly updateTicketPriorityUseCase: UpdateTicketPriorityUseCase,
        private readonly addTicketInternalNoteUseCase: AddTicketInternalNoteUseCase,
        private readonly toggleCounterpartyMediationUseCase: ToggleCounterpartyMediationUseCase,
        private readonly requestCallbackUseCase: RequestCallbackUseCase,
        private readonly logPhoneCallUseCase: LogPhoneCallUseCase,
        private readonly getTicketCallLogsUseCase: GetTicketCallLogsUseCase,
        private readonly createTicketUploadUrlUseCase: CreateTicketUploadUrlUseCase
    ) {}

    private parseEnum<T extends Record<string, string>>(
        raw: unknown,
        enumObj: T
    ): T[keyof T] | undefined {
        if (typeof raw !== "string" || !raw.trim()) return undefined;
        const normalized = raw.trim().toUpperCase();
        return Object.values(enumObj).includes(normalized as T[keyof T])
            ? (normalized as T[keyof T])
            : undefined;
    }

    createTicket = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const reporterId = req.user?.id;
            if (!reporterId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const ticket = await this.createTicketUseCase.execute({
                reporterId,
                reporterRole: req.body.reporterRole,
                category: req.body.category,
                referenceId: req.body.referenceId,
                subject: req.body.subject,
                description: req.body.description,
                attachments: req.body.attachments,
                priority: req.body.priority,
            });

            ResponseHandler.success(
                res,
                HttpStatus.CREATED,
                "Support ticket created successfully",
                ticket
            );
        } catch (error) {
            next(error);
        }
    };

    getMyTickets = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const reporterId = req.user?.id;
            if (!reporterId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const portalRole = this.parseEnum(
                req.query.portalRole,
                TicketReporterRole
            );
            const status = this.parseEnum(req.query.status, TicketStatus);
            const category = this.parseEnum(req.query.category, TicketCategory);
            const search =
                typeof req.query.search === "string" ? req.query.search : undefined;
            const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
            const limit = req.query.limit
                ? parseInt(String(req.query.limit), 10)
                : 15;

            const result = await this.getMyTicketsUseCase.execute({
                reporterId,
                portalRole,
                status,
                category,
                search,
                page,
                limit,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Tickets fetched successfully",
                result
            );
        } catch (error) {
            next(error);
        }
    };

    getLinkableResources = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const reporterId = req.user?.id;
            if (!reporterId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const category = this.parseEnum(req.query.category, TicketCategory);
            if (!category) {
                throw new AppError("Valid category is required", HttpStatus.BAD_REQUEST);
            }

            const reporterRole =
                this.parseEnum(req.query.reporterRole, TicketReporterRole) ??
                TicketReporterRole.CUSTOMER;

            const items = await this.getLinkableResourcesUseCase.execute({
                category,
                reporterId,
                reporterRole,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Linkable resources fetched successfully",
                items
            );
        } catch (error) {
            next(error);
        }
    };

    getTicketById = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const ticket = await this.getTicketByIdUseCase.execute({
                ticketId: String(req.params.id),
                requesterId: userId,
                isAdmin: false,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Ticket retrieved successfully",
                ticket
            );
        } catch (error) {
            next(error);
        }
    };

    updateTicketStatusByUser = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const updated = await this.updateTicketStatusUseCase.execute({
                ticketId: String(req.params.id),
                actorId: userId,
                isAdmin: false,
                status: req.body.status,
                resolutionSummary: req.body.resolutionSummary,
                reason: req.body.reason,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Ticket status updated successfully",
                updated
            );
        } catch (error) {
            next(error);
        }
    };

    requestCallback = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const log = await this.requestCallbackUseCase.execute({
                ticketId: String(req.params.id),
                userId,
                phoneNumber: req.body.phoneNumber,
                preferredTime: req.body.preferredTime,
                notes: req.body.notes,
            });

            ResponseHandler.success(
                res,
                HttpStatus.CREATED,
                "Callback request logged successfully",
                log
            );
        } catch (error) {
            next(error);
        }
    };

    getCallLogs = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const logs = await this.getTicketCallLogsUseCase.execute({
                ticketId: String(req.params.id),
                requesterId: userId,
                isAdmin: false,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Call logs retrieved successfully",
                logs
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

            const data = await this.createTicketUploadUrlUseCase.execute({
                fileName: req.body.fileName,
                fileType: req.body.fileType,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Ticket upload URL generated successfully",
                data
            );
        } catch (error) {
            next(error);
        }
    };

    // ==================== ADMIN HANDLERS ====================

    getAdminAgents = async (
        _req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const admins = await this.getAdminAgentsUseCase.execute();
            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Admin agents fetched successfully",
                admins
            );
        } catch (error) {
            next(error);
        }
    };

    getAdminTickets = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const status = this.parseEnum(req.query.status, TicketStatus);
            const category = this.parseEnum(req.query.category, TicketCategory);
            const priority = this.parseEnum(req.query.priority, TicketPriority);
            const rawAssigned =
                typeof req.query.assignedAdminId === "string"
                    ? req.query.assignedAdminId.trim()
                    : undefined;
            const unassignedOnly = rawAssigned === "UNASSIGNED";
            const assignedAdminId =
                rawAssigned && rawAssigned !== "UNASSIGNED" && rawAssigned !== "ALL"
                    ? rawAssigned
                    : undefined;
            const search =
                typeof req.query.search === "string" ? req.query.search : undefined;
            const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
            const limit = req.query.limit
                ? parseInt(String(req.query.limit), 10)
                : 20;

            const result = await this.getAdminTicketsUseCase.execute({
                status,
                category,
                priority,
                assignedAdminId,
                unassignedOnly,
                search,
                page,
                limit,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Admin ticket queue fetched successfully",
                result
            );
        } catch (error) {
            next(error);
        }
    };

    getAdminTicketById = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminId = req.user?.id;
            if (!adminId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const ticket = await this.getTicketByIdUseCase.execute({
                ticketId: String(req.params.id),
                requesterId: adminId,
                isAdmin: true,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Ticket retrieved successfully",
                ticket
            );
        } catch (error) {
            next(error);
        }
    };

    assignTicket = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminId = req.user?.id;
            if (!adminId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const updated = await this.assignTicketUseCase.execute({
                ticketId: String(req.params.id),
                assignedAdminId: req.body.assignedAdminId,
                assignedByAdminId: adminId,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Ticket assigned successfully",
                updated
            );
        } catch (error) {
            next(error);
        }
    };

    updateTicketStatusByAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminId = req.user?.id;
            if (!adminId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const updated = await this.updateTicketStatusUseCase.execute({
                ticketId: String(req.params.id),
                actorId: adminId,
                isAdmin: true,
                status: req.body.status,
                resolutionSummary: req.body.resolutionSummary,
                reason: req.body.reason,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Ticket status updated successfully",
                updated
            );
        } catch (error) {
            next(error);
        }
    };

    updateTicketPriority = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminId = req.user?.id;
            if (!adminId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const updated = await this.updateTicketPriorityUseCase.execute({
                ticketId: String(req.params.id),
                adminId,
                priority: req.body.priority,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Ticket priority updated successfully",
                updated
            );
        } catch (error) {
            next(error);
        }
    };

    addInternalNote = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminId = req.user?.id;
            if (!adminId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const updated = await this.addTicketInternalNoteUseCase.execute({
                ticketId: String(req.params.id),
                adminId,
                content: req.body.content,
            });

            ResponseHandler.success(
                res,
                HttpStatus.CREATED,
                "Internal note added successfully",
                updated
            );
        } catch (error) {
            next(error);
        }
    };

    toggleMediation = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminId = req.user?.id;
            if (!adminId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const updated = await this.toggleCounterpartyMediationUseCase.execute({
                ticketId: String(req.params.id),
                adminId,
                includeCounterpartyInChat: req.body.includeCounterpartyInChat,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Mediation settings updated successfully",
                updated
            );
        } catch (error) {
            next(error);
        }
    };

    logPhoneCall = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminId = req.user?.id;
            if (!adminId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const log = await this.logPhoneCallUseCase.execute({
                ticketId: String(req.params.id),
                adminId,
                targetRole: req.body.targetRole,
                phoneNumber: req.body.phoneNumber,
                callType: req.body.callType,
                outcome: req.body.outcome,
                durationSeconds: req.body.durationSeconds,
                notes: req.body.notes,
            });

            ResponseHandler.success(
                res,
                HttpStatus.CREATED,
                "Phone call logged successfully",
                log
            );
        } catch (error) {
            next(error);
        }
    };

    getAdminCallLogs = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminId = req.user?.id;
            if (!adminId) throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);

            const logs = await this.getTicketCallLogsUseCase.execute({
                ticketId: String(req.params.id),
                requesterId: adminId,
                isAdmin: true,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Call logs retrieved successfully",
                logs
            );
        } catch (error) {
            next(error);
        }
    };
}
