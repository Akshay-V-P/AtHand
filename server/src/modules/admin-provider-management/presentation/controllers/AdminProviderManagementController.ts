import { NextFunction, Request, Response } from "express";
import { z, ZodError } from "zod";
import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { ProviderService } from "../../../provider-service/domain/entities/ProviderService";
import { GetDocumentsDto } from "../../../provider/application/dtos/GetDocumentsDto";
import { GetProviderDto } from "../../../provider/application/dtos/GetProviderDto";
import { UpdateProviderDto } from "../../../provider/application/dtos/UpdateProviderDto";
import { UpdateDocumentUsecase } from "../../../provider/application/usecases/UpdateDocumentUsecase";
import { Provider } from "../../../provider/domain/entities/Provider";
import { ProviderDocument } from "../../../provider/domain/entities/ProviderDocument";
import { ProviderFilter } from "../../../provider/domain/types/ProviderFilter";
import { ProviderDocumentUpdateDTO } from "../../../providerApplication/application/dtos/ProviderDocumentUpdateDTO";
import type {
    GetProviderPerformanceMetricsDTO,
    ProviderMetricsPeriod,
    ProviderPerformanceMetricsResponseDTO,
} from "../../application/dtos/ProviderPerformanceMetricsDTO";
import {
    AdminProviderServicesResponseDTO,
    AdminUpdateProviderServiceDTO,
    BlockProviderServiceDTO,
    GetAdminProviderServicesDTO,
} from "../../application/dtos/ProviderServiceManagementDTO";
import { UpdateProviderStatusDTO } from "../../application/dtos/UpdateProviderStatusDTO";
import { RESPONSE_MESSAGES } from "../constants/RESPONSE_MESSAGES";

const businessDetailsUpdateSchema = z
    .object({
        businessName: z.string().trim().min(3),
        contactPerson: z.string().trim().min(3),
        phone: z.string().trim().min(10).max(15),
        email: z.email().trim(),
        location: z.object({
            address: z.object({
                street: z.string().trim().min(3),
                city: z.string().trim().min(3),
                district: z.string().trim().min(3),
                state: z.string().trim().min(2),
                pincode: z.string().trim().length(6),
            }),
            coordinates: z.object({
                type: z.literal("Point"),
                coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
            }),
        }),
    })
    .strict();

export class AdminProviderManagementController {
    constructor(
        private readonly fetchProvidersUsecase: IUsecase<ProviderFilter, PaginatedResult<Provider>>,
        private readonly getProviderUsecase: IUsecase<GetProviderDto, Provider | null>,
        private readonly updateProviderUsecase: IUsecase<UpdateProviderDto, Provider>,
        private readonly getDocumentsUsecase: IUsecase<GetDocumentsDto, ProviderDocument[] | null>,
        private readonly updateDocumentUsecase: UpdateDocumentUsecase,
        private readonly updateProviderStatusUsecase: IUsecase<UpdateProviderStatusDTO, Provider>,
        private readonly getAdminProviderServicesUsecase: IUsecase<
            GetAdminProviderServicesDTO,
            AdminProviderServicesResponseDTO
        >,
        private readonly getProviderPerformanceMetricsUsecase: IUsecase<
            GetProviderPerformanceMetricsDTO,
            ProviderPerformanceMetricsResponseDTO
        >,
        private readonly adminUpdateProviderServiceUsecase: IUsecase<
            AdminUpdateProviderServiceDTO,
            ProviderService
        >,
        private readonly blockProviderServiceUsecase: IUsecase<
            BlockProviderServiceDTO,
            ProviderService
        >,
        private readonly unblockProviderServiceUsecase: IUsecase<string, ProviderService>
    ) {}

    fetchProviders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const query = req.query;
            const page = Number(query.page) || 1;
            const limit = Number(query.limit) <= 10 ? Number(query.limit) : 10;

            const search = typeof query.search === "string" ? query.search : undefined;
            const status = typeof query.status === "string" ? (query.status as any) : undefined;
            const categoryId = typeof query.categoryId === "string" ? query.categoryId : undefined;
            const sort = typeof query.sort === "string" ? query.sort : undefined;
            const sortOrder =
                typeof query.sortOrder === "string" &&
                (query.sortOrder === "asc" || query.sortOrder === "desc")
                    ? query.sortOrder
                    : undefined;

            const providers = await this.fetchProvidersUsecase.execute({
                ...query,
                page,
                limit,
                search,
                status,
                categoryId,
                sort,
                sortOrder,
            });
            ResponseHandler.success(res, HttpStatus.OK, RESPONSE_MESSAGES.FETCHED_PROVIDER, providers);
        } catch (error) {
            next(error);
        }
    };

    getProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            const responseData = await this.getProviderUsecase.execute({ id });
            ResponseHandler.success(res, HttpStatus.OK, RESPONSE_MESSAGES.FOUND_PROVIDER, responseData);
        } catch (error) {
            next(error);
        }
    };

    updateProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = req.params.id as string;
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, RESPONSE_MESSAGES.PROVIDE_ID);
                return;
            }

            const updateData = businessDetailsUpdateSchema.parse(req.body);
            const provider = await this.updateProviderUsecase.execute({ id, updateData });
            ResponseHandler.success(res, HttpStatus.OK, RESPONSE_MESSAGES.UPDATED_PROVIDER, provider);
        } catch (error) {
            if (error instanceof ZodError) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Validation failed", error.issues);
                return;
            }
            next(error);
        }
    };

    getDocuments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const providerId = (req.params.id || req.query.id) as string;

            if (!providerId) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, RESPONSE_MESSAGES.PROVIDE_ID);
                return;
            }

            const dto: GetDocumentsDto = { id: providerId };
            const documents = await this.getDocumentsUsecase.execute(dto);
            ResponseHandler.success(res, HttpStatus.OK, RESPONSE_MESSAGES.FETCHED_DOCUMENTS, documents);
        } catch (error) {
            next(error);
        }
    };

    updateDocument = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = req.params.id as string;

            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, RESPONSE_MESSAGES.DOCUMENT_ID_NEEDED);
                return;
            }

            const { documentType, documentKey, remarks, verificationStatus } = req.body;
            const updateData: ProviderDocumentUpdateDTO = {
                documentType,
                documentKey,
                remarks,
                verificationStatus,
            };

            await this.updateDocumentUsecase.execute({ id, updateData });
            ResponseHandler.success(res, HttpStatus.OK, RESPONSE_MESSAGES.DOCUMENT_UPDATED);
        } catch (error) {
            next(error);
        }
    };

    updateProviderStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = req.params.id as string;
            const { status } = req.body;

            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, RESPONSE_MESSAGES.PROVIDE_ID);
                return;
            }

            const provider = await this.updateProviderStatusUsecase.execute({ id, status });
            ResponseHandler.success(res, HttpStatus.OK, RESPONSE_MESSAGES.UPDATED_PROVIDER, provider);
        } catch (error) {
            next(error);
        }
    };

    getServices = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const providerId = req.params.id as string;
            if (!providerId) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, RESPONSE_MESSAGES.PROVIDE_ID);
                return;
            }

            const rawPage = Number(req.query.page);
            const rawLimit = Number(req.query.limit);
            const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
            const limit =
                Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 50) : 5;

            const search = typeof req.query.search === "string" ? req.query.search : undefined;
            const categoryId =
                typeof req.query.categoryId === "string" && req.query.categoryId.trim()
                    ? req.query.categoryId
                    : undefined;
            const status =
                typeof req.query.status === "string" && req.query.status.trim()
                    ? req.query.status
                    : undefined;

            const result = await this.getAdminProviderServicesUsecase.execute({
                providerId,
                page,
                limit,
                search,
                categoryId,
                status,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                RESPONSE_MESSAGES.FETCHED_PROVIDER_SERVICES,
                result
            );
        } catch (error) {
            next(error);
        }
    };

    getMetrics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const providerId = String(req.params.id || "").trim();
            if (!providerId) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, RESPONSE_MESSAGES.PROVIDE_ID);
                return;
            }

            const rawPeriod =
                typeof req.query.period === "string" ? req.query.period.trim() : undefined;

            const result = await this.getProviderPerformanceMetricsUsecase.execute({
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

    updateService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = req.params.id as string;
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, RESPONSE_MESSAGES.PROVIDE_ID);
                return;
            }

            const service = await this.adminUpdateProviderServiceUsecase.execute({
                id,
                ...req.body,
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                RESPONSE_MESSAGES.UPDATED_PROVIDER_SERVICE,
                service
            );
        } catch (error) {
            next(error);
        }
    };

    blockService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = req.params.id as string;
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, RESPONSE_MESSAGES.PROVIDE_ID);
                return;
            }

            const { reason } = req.body;
            const service = await this.blockProviderServiceUsecase.execute({ id, reason });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                RESPONSE_MESSAGES.BLOCKED_PROVIDER_SERVICE,
                service
            );
        } catch (error) {
            next(error);
        }
    };

    unblockService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = req.params.id as string;
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, RESPONSE_MESSAGES.PROVIDE_ID);
                return;
            }

            const service = await this.unblockProviderServiceUsecase.execute(id);

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                RESPONSE_MESSAGES.UNBLOCKED_PROVIDER_SERVICE,
                service
            );
        } catch (error) {
            next(error);
        }
    };
}
