import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { DashboardRange } from "../../application/dtos/ProviderDashboardDTO";
import { GetProviderDashboardUseCase } from "../../application/usecases/GetProviderDashboardUseCase";

export class GetProviderDashboardController {
    constructor(
        private readonly getProviderDashboardUseCase: GetProviderDashboardUseCase
    ) {}

    readonly handler = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            const rawRange = String(req.query.range || "week").toLowerCase();
            const range: DashboardRange =
                rawRange === "day" || rawRange === "week" || rawRange === "month"
                    ? rawRange
                    : "week";

            const data = await this.getProviderDashboardUseCase.execute({ userId, range });
            ResponseHandler.success(res, HttpStatus.OK, "Provider dashboard fetched successfully", data);
        } catch (error) {
            next(error);
        }
    };
}
