import { Request, Response, NextFunction } from "express";
import { CreateServiceRequestUseCase } from "../../application/usecases/CreateServiceRequestUseCase";
import { UpdateServiceRequestUseCase } from "../../application/usecases/UpdateServiceRequestUseCase";
import { CancelServiceRequestUseCase } from "../../application/usecases/CancelServiceRequestUseCase";
import { GetServiceRequestUseCase } from "../../application/usecases/GetServiceRequestUseCase";
import { GetUserServiceRequestsUseCase } from "../../application/usecases/GetUserServiceRequestsUseCase";
import { GetNearbyServiceRequestsUseCase } from "../../application/usecases/GetNearbyServiceRequestsUseCase";
import {
    CreateServiceRequestDTO,
    GetServiceRequestsDTO,
    UpdateServiceRequestDTO,
} from "../../application/dtos/ServiceRequestDTOs";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ServiceRequestStatus } from "../../domain/enums/ServiceRequestStatus";

const SCOPE_STATUS_MAP: Record<string, ServiceRequestStatus[]> = {
    active: [
        ServiceRequestStatus.OPEN,
        ServiceRequestStatus.QUOTING,
        ServiceRequestStatus.QUOTE_ACCEPTED,
        ServiceRequestStatus.IN_PROGRESS,
    ],
    open: [
        ServiceRequestStatus.OPEN,
        ServiceRequestStatus.QUOTING,
    ],
    history: [
        ServiceRequestStatus.COMPLETED,
        ServiceRequestStatus.CANCELLED,
    ],
};

export class ServiceRequestController {
    constructor(
        private readonly createServiceRequestUseCase: CreateServiceRequestUseCase,
        private readonly updateServiceRequestUseCase: UpdateServiceRequestUseCase,
        private readonly cancelServiceRequestUseCase: CancelServiceRequestUseCase,
        private readonly getServiceRequestUseCase: GetServiceRequestUseCase,
        private readonly getUserServiceRequestsUseCase: GetUserServiceRequestsUseCase,
        private readonly getNearbyServiceRequestsUseCase: GetNearbyServiceRequestsUseCase
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "User not authenticated");
                return;
            }

            const dto: CreateServiceRequestDTO = {
                ...req.body,
                userId,
            };

            if ((!dto.categoryId && !dto.providerId) || !dto.title || !dto.description || !dto.address) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Missing required fields");
                return;
            }

            const serviceRequest = await this.createServiceRequestUseCase.execute(dto);
            ResponseHandler.success(res, HttpStatus.CREATED, "Service request created successfully", serviceRequest);
        } catch (error: any) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "User not authenticated");
                return;
            }

            const dto: UpdateServiceRequestDTO = {
                ...req.body,
                id: req.params.id,
            };

            const serviceRequest = await this.updateServiceRequestUseCase.execute(dto, userId);
            ResponseHandler.success(res, HttpStatus.OK, "Service request updated successfully", serviceRequest);
        } catch (error: any) {
            next(error);
        }
    };

    cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "User not authenticated");
                return;
            }

            const id = req.params.id as string;
            const serviceRequest = await this.cancelServiceRequestUseCase.execute(id, userId);

            ResponseHandler.success(res, HttpStatus.OK, "Service request cancelled successfully", serviceRequest);
        } catch (error: any) {
            next(error);
        }
    };

    get = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "User not authenticated");
                return;
            }

            const id = req.params.id as string;
            const serviceRequest = await this.getServiceRequestUseCase.execute(id, userId);

            ResponseHandler.success(res, HttpStatus.OK, "Service request retrieved successfully", serviceRequest);
        } catch (error: any) {
            next(error);
        }
    };

    list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "User not authenticated");
                return;
            }

            const rawScope =
                typeof req.query.scope === "string" ? req.query.scope.trim().toLowerCase() : "";
            const scopeStatuses = rawScope ? SCOPE_STATUS_MAP[rawScope] : undefined;
            const rawStatus =
                typeof req.query.status === "string" && req.query.status.trim()
                    ? (req.query.status.trim() as ServiceRequestStatus)
                    : undefined;

            const dto: GetServiceRequestsDTO = {
                userId,
                page: Math.max(1, Number(req.query.page) || 1),
                limit: Math.max(1, Math.min(50, Number(req.query.limit) || 10)),
                status: rawStatus,
                statuses: !rawStatus && scopeStatuses ? scopeStatuses : undefined,
            };

            const result = await this.getUserServiceRequestsUseCase.execute(dto);

            ResponseHandler.success(res, HttpStatus.OK, "Service requests retrieved successfully", result);
        } catch (error: any) {
            next(error);
        }
    };

    getNearby = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { lat, lng, radius, categoryId, page, limit } = req.query;

            if (!lat || !lng || !radius || !categoryId) {
                ResponseHandler.error(
                    res,
                    HttpStatus.BAD_REQUEST,
                    "Missing required query parameters: lat, lng, radius, categoryId"
                );
                return;
            }

            const pageNumber = parseInt(page as string) || 1;
            const limitNumber = parseInt(limit as string) || 10;
            const latitude = parseFloat(lat as string);
            const longitude = parseFloat(lng as string);
            const radiusInKm = parseFloat(radius as string);

            if (isNaN(latitude) || isNaN(longitude) || isNaN(radiusInKm)) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Invalid numerical parameters");
                return;
            }

            const excludeId = req.user?.id;

            const result = await this.getNearbyServiceRequestsUseCase.execute(
                categoryId as string,
                latitude,
                longitude,
                radiusInKm,
                pageNumber,
                limitNumber,
                excludeId!
            );

            ResponseHandler.success(res, HttpStatus.OK, "Nearby service requests fetched successfully", result);
        } catch (error: any) {
            next(error);
        }
    };
}
