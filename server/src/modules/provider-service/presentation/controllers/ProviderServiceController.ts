import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import {
    CreateProviderServiceDTO,
    GetProviderServicesDTO,
    NearbyServicesFilter,
    PopularServicesFilter,
    UpdateProviderServiceDTO,
} from "../../application/dtos/ProviderServiceDTOs";
import { CreateProviderServiceUsecase } from "../../application/usecases/CreateProviderServiceUsecase";
import { GetNearbyServicesUsecase } from "../../application/usecases/GetNearbyServicesUsecase";
import { GetPopularServicesUsecase } from "../../application/usecases/GetPopularServicesUsecase";
import { GetProviderCatalogAnalyticsUsecase } from "../../application/usecases/GetProviderCatalogAnalyticsUsecase";
import { GetProviderServiceUsecase } from "../../application/usecases/GetProviderServiceUsecase";
import { GetProviderServicesUsecase } from "../../application/usecases/GetProviderServicesUsecase";
import { GetUploadUrlUsecase } from "../../application/usecases/GetUploadUrlUsecase";
import { UpdateProviderServiceUsecase } from "../../application/usecases/UpdateProviderServiceUsecase";

export class ProviderServiceController {
    constructor(
        private readonly createProviderServiceUsecase: CreateProviderServiceUsecase,
        private readonly getProviderServiceUsecase: GetProviderServiceUsecase,
        private readonly getProviderServicesUsecase: GetProviderServicesUsecase,
        private readonly getProviderCatalogAnalyticsUsecase: GetProviderCatalogAnalyticsUsecase,
        private readonly updateProviderServiceUsecase: UpdateProviderServiceUsecase,
        private readonly getUploadUrlUsecase: GetUploadUrlUsecase,
        private readonly getNearbyServicesUsecase: GetNearbyServicesUsecase,
        private readonly getPopularServicesUsecase: GetPopularServicesUsecase
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto: CreateProviderServiceDTO = {
                ...req.body,
                providerId: req.provider?.id || req.body.providerId,
            };
            if (!dto.providerId || !dto.categoryId || !dto.name || dto.startingPrice === undefined || !dto.pricingType) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Missing required fields");
                return;
            }

            const service = await this.createProviderServiceUsecase.execute(dto);
            ResponseHandler.success(res, HttpStatus.CREATED, "Provider service created successfully", service);
        } catch (error: any) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params;
            const service = await this.getProviderServiceUsecase.execute(id as string);
            if (!service) {
                ResponseHandler.error(res, HttpStatus.NOT_FOUND, "Service not found");
                return;
            }
            if (req.provider?.id && String(service.providerId) !== req.provider.id) {
                ResponseHandler.error(
                    res,
                    HttpStatus.FORBIDDEN,
                    "You do not have permission to access this service"
                );
                return;
            }
            ResponseHandler.success(res, HttpStatus.OK, "Provider service retrieved successfully", service);
        } catch (error: any) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const options: GetProviderServicesDTO = {
                page: parseInt(req.query.page as string) || 1,
                limit: parseInt(req.query.limit as string) || 10,
                search: req.query.search as string | undefined,
                categoryId: req.query.categoryId as string | undefined,
                providerId: req.provider?.id || (req.query.providerId as string | undefined),
                status: req.query.status as string | undefined,
            };
            const result = await this.getProviderServicesUsecase.execute(options);
            ResponseHandler.success(res, HttpStatus.OK, "Provider services retrieved successfully", result);
        } catch (error: any) {
            next(error);
        }
    };

    getCatalogAnalytics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params;
            if (req.provider?.id) {
                const existing = await this.getProviderServiceUsecase.execute(id as string);
                if (!existing) {
                    ResponseHandler.error(res, HttpStatus.NOT_FOUND, "Service not found");
                    return;
                }
                if (String(existing.providerId) !== req.provider.id) {
                    ResponseHandler.error(
                        res,
                        HttpStatus.FORBIDDEN,
                        "You do not have permission to update this service"
                    );
                    return;
                }
            }
            const dto: UpdateProviderServiceDTO = { id, ...req.body };
            const service = await this.updateProviderServiceUsecase.execute(dto);
            if (!service) {
                ResponseHandler.error(res, HttpStatus.NOT_FOUND, "Service not found");
                return;
            }
            ResponseHandler.success(res, HttpStatus.OK, "Provider service updated successfully", service);
        } catch (error: any) {
            next(error);
        }
    };

    createUploadUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { fileName, fileType } = req.body;

            if (!fileName || !fileType) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "fileName and fileType are required");
                return;
            }

            const data = await this.getUploadUrlUsecase.execute(fileName, fileType);
            ResponseHandler.success(res, HttpStatus.CREATED, "Upload URL created successfully", data);
        } catch (error: any) {
            next(error);
        }
    };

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
