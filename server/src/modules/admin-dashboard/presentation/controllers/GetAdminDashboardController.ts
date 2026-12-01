import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { GetAdminDashboardUseCase } from "../../application/usecases/GetAdminDashboardUseCase";

export class GetAdminDashboardController {
    constructor(
        private readonly getAdminDashboardUseCase: GetAdminDashboardUseCase
    ) {}

    readonly handle = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const roles = req.user?.role;
            const isAdmin = Array.isArray(roles)
                ? roles.includes(UserRole.ADMIN)
                : roles === UserRole.ADMIN;

            if (!req.user?.id || !isAdmin) {
                ResponseHandler.error(
                    res,
                    req.user?.id ? HttpStatus.FORBIDDEN : HttpStatus.UNAUTHORIZED,
                    req.user?.id ? "Admin access required" : "Unauthorized"
                );
                return;
            }

            const data = await this.getAdminDashboardUseCase.execute({
                period: req.query.period,
                granularity: req.query.granularity,
                startDate: req.query.startDate,
                endDate: req.query.endDate,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Admin dashboard fetched successfully",
                data
            );
        } catch (error) {
            next(error);
        }
    };
}
