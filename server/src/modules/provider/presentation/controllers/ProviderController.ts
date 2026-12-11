import { NextFunction, Request, Response } from "express";
import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { DashboardRange } from "../../application/dtos/ProviderDashboardDTO";
import { PublicProviderProfileDTO } from "../../application/dtos/PublicProviderProfileDTO";
import { GetProviderDashboardUseCase } from "../../application/usecases/GetProviderDashboardUseCase";
import { GetPublicProviderProfileInput } from "../../application/usecases/GetPublicProviderProfileUsecase";
import { Provider } from "../../domain/entities/Provider";
import { ProviderFilter } from "../../domain/types/ProviderFilter";

export class ProviderController {
    constructor(
        private readonly fetchPublicProvidersUsecase: IUsecase<ProviderFilter, PaginatedResult<Provider>>,
        private readonly getPublicProviderProfileUsecase: IUsecase<
            GetPublicProviderProfileInput,
            PublicProviderProfileDTO
        >,
        private readonly getProviderDashboardUseCase: GetProviderDashboardUseCase
    ) {}

    getProviderDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

    fetchPublicProviders = async (req: Request, res: Response): Promise<void> => {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            const search = (req.query.search as string) || "";
            const categoryId = (req.query.categoryId as string) || undefined;
            const minRating = parseFloat(req.query.minRating as string) || undefined;
            const sort = (req.query.sort as string) || undefined;
            const sortOrder = (req.query.sortOrder as "asc" | "desc") || "desc";

            const lat = parseFloat(req.query.lat as string);
            const lng = parseFloat(req.query.lng as string);
            const radiusKm = parseFloat(req.query.radius as string) || 10;

            let location: any = undefined;
            if (!isNaN(lat) && !isNaN(lng)) {
                location = {
                    latitude: lat,
                    longitude: lng,
                    radiusKm,
                };
            }

            const filter: ProviderFilter = {
                page,
                limit,
                search,
                categoryId,
                minRating,
                sort,
                sortOrder,
                location,
            };

            const data = await this.fetchPublicProvidersUsecase.execute(filter);

            res.status(200).json({ success: true, message: "Providers fetched successfully", data });
        } catch (error: any) {
            console.error("Fetch Public Providers Error:", error);
            res.status(500).json({ success: false, message: error.message, error });
        }
    };

    getPublicProviderProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const providerId = req.params.id as string;
            const lat = req.query.lat ? parseFloat(req.query.lat as string) : undefined;
            const lng = req.query.lng ? parseFloat(req.query.lng as string) : undefined;

            const result = await this.getPublicProviderProfileUsecase.execute({
                providerId,
                lat: lat !== undefined && !isNaN(lat) ? lat : undefined,
                lng: lng !== undefined && !isNaN(lng) ? lng : undefined,
            });

            ResponseHandler.success(res, HttpStatus.OK, "Provider profile retrieved successfully", result);
        } catch (error) {
            next(error);
        }
    };
}
