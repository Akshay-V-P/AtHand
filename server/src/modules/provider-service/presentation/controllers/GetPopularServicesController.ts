import { Request, Response, NextFunction } from "express";
import { GetPopularServicesUsecase } from "../../application/usecases/GetPopularServicesUsecase";
import { PopularServicesFilter } from "../../application/dtos/ProviderServiceDTOs";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";

export class GetPopularServicesController {
    constructor(private readonly getPopularServicesUsecase: GetPopularServicesUsecase) {}

    getPopular = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const parsedLat = req.query.lat !== undefined ? parseFloat(req.query.lat as string) : NaN;
            const parsedLng = req.query.lng !== undefined ? parseFloat(req.query.lng as string) : NaN;
            const parsedRadius =
                req.query.radius !== undefined ? parseFloat(req.query.radius as string) : NaN;
            const parsedLimit =
                req.query.limit !== undefined ? parseInt(req.query.limit as string, 10) : NaN;

            const filter: PopularServicesFilter = {
                limit: !Number.isNaN(parsedLimit) ? parsedLimit : 8,
                categoryId:
                    typeof req.query.categoryId === "string" && req.query.categoryId.trim()
                        ? req.query.categoryId.trim()
                        : undefined,
                lat: !Number.isNaN(parsedLat) ? parsedLat : null,
                lng: !Number.isNaN(parsedLng) ? parsedLng : null,
                radiusKm: !Number.isNaN(parsedRadius) ? parsedRadius : 25,
            };

            const services = await this.getPopularServicesUsecase.execute(filter);
            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Popular services retrieved successfully",
                services
            );
        } catch (error) {
            next(error);
        }
    };
}
