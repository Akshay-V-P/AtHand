import { NextFunction, Request, Response } from "express";
import { IUsecase } from "../../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../../shared/presentation/ResponseHandler";
import type {
    GetProviderPerformanceMetricsDTO,
    ProviderMetricsPeriod,
    ProviderPerformanceMetricsResponseDTO,
} from "../../../application/dtos/ProviderPerformanceMetricsDTO";
import { RESPONSE_MESSAGES } from "../../constants/RESPONSE_MESSAGES";

export class GetProviderMetricsController {
    constructor(
        private readonly getProviderPerformanceMetricsUsecase: IUsecase<
            GetProviderPerformanceMetricsDTO,
            ProviderPerformanceMetricsResponseDTO
        >
    ) {}

    getMetrics = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const providerId = String(req.params.id || "").trim();
            if (!providerId) {
                ResponseHandler.error(
                    res,
                    HttpStatus.BAD_REQUEST,
                    RESPONSE_MESSAGES.PROVIDE_ID
                );
                return;
            }

            const rawPeriod =
                typeof req.query.period === "string"
                    ? req.query.period.trim()
                    : undefined;

            const result =
                await this.getProviderPerformanceMetricsUsecase.execute({
                    providerId,
                    period: rawPeriod as ProviderMetricsPeriod | undefined,
                });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                RESPONSE_MESSAGES.FETCHED_PROVIDER_METRICS,
                result
            );
        } catch (error) {
            next(error);
        }
    };
}
