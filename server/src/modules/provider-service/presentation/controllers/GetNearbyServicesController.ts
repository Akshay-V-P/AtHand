import { Request, Response, NextFunction } from "express";
import { GetNearbyServicesUsecase } from "../../application/usecases/GetNearbyServicesUsecase";
import { NearbyServicesFilter } from "../../application/dtos/ProviderServiceDTOs";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";

export class GetNearbyServicesController {
    constructor(private getNearbyServicesUsecase: GetNearbyServicesUsecase) {}

    getNearby = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const parsedPage = parseInt(req.query.page as string, 10);
            const parsedLimit = parseInt(req.query.limit as string, 10);
            const parsedLat = req.query.lat !== undefined ? parseFloat(req.query.lat as string) : NaN;
            const parsedLng = req.query.lng !== undefined ? parseFloat(req.query.lng as string) : NaN;
            const parsedRadius =
                req.query.radius !== undefined ? parseFloat(req.query.radius as string) : NaN;
            const parsedMinRating =
                req.query.minRating !== undefined ? parseFloat(req.query.minRating as string) : NaN;

            const hasValidCoords = !Number.isNaN(parsedLat) && !Number.isNaN(parsedLng);

            const filter: NearbyServicesFilter = {
                page: !Number.isNaN(parsedPage) && parsedPage > 0 ? parsedPage : 1,
                limit: !Number.isNaN(parsedLimit) && parsedLimit > 0 ? parsedLimit : 10,
                search:
                    typeof req.query.search === "string" && req.query.search.trim()
                        ? req.query.search.trim()
                        : undefined,
                categoryId:
                    typeof req.query.categoryId === "string" && req.query.categoryId.trim()
                        ? req.query.categoryId.trim()
                        : undefined,
                urgency:
                    typeof req.query.urgency === "string" && req.query.urgency.trim()
                        ? req.query.urgency.trim()
                        : undefined,
                lat: hasValidCoords ? parsedLat : null,
                lng: hasValidCoords ? parsedLng : null,
                radiusKm: !Number.isNaN(parsedRadius) && parsedRadius > 0 ? parsedRadius : 15,
                minRating: !Number.isNaN(parsedMinRating) ? parsedMinRating : undefined,
                sortField:
                    typeof req.query.sort === "string" && req.query.sort.trim()
                        ? req.query.sort.trim()
                        : undefined,
                sortOrder:
                    req.query.sortOrder === "asc" || req.query.sortOrder === "desc"
                        ? req.query.sortOrder
                        : undefined,
            };

            const result = await this.getNearbyServicesUsecase.execute(filter);

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Nearby services retrieved successfully",
                result
            );
        } catch (error) {
            next(error);
        }
    };
}
