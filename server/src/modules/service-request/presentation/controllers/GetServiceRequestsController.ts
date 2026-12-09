import { Request, Response, NextFunction } from "express";
import { GetUserServiceRequestsUseCase } from "../../application/usecases/GetUserServiceRequestsUseCase";
import { GetServiceRequestsDTO } from "../../application/dtos/ServiceRequestDTOs";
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

export class GetServiceRequestsController {
    constructor(private getUserServiceRequestsUseCase: GetUserServiceRequestsUseCase) { }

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
}
