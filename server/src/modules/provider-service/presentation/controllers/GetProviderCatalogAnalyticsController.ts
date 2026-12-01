import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { GetProviderCatalogAnalyticsUsecase } from "../../application/usecases/GetProviderCatalogAnalyticsUsecase";

export class GetProviderCatalogAnalyticsController {
    constructor(
        private readonly getProviderCatalogAnalyticsUsecase: GetProviderCatalogAnalyticsUsecase
    ) {}

    readonly handle = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            const requestedProviderId =
                typeof req.query.providerId === "string" && req.query.providerId.trim()
                    ? req.query.providerId.trim()
                    : undefined;

            const data = await this.getProviderCatalogAnalyticsUsecase.execute({
                userId,
                requestedProviderId,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Provider catalog analytics fetched successfully",
                data
            );
        } catch (error) {
            next(error);
        }
    };
}
