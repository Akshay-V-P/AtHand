import { NextFunction, Request, Response } from "express";
import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { CategoryResponseDTO } from "../../../category/application/dtos/CategoryResponseDTO";
import { GetCategoriesDTO } from "../../../category/application/dtos/GetCategoriesDTO";
import { CategoryStatus } from "../../../category/domain/enums/CategoryStatus";
import { GetProviderDto } from "../../../provider/application/dtos/GetProviderDto";
import { UpdateProviderDto } from "../../../provider/application/dtos/UpdateProviderDto";
import { Provider } from "../../../provider/domain/entities/Provider";
import { ProviderDocument } from "../../../provider/domain/entities/ProviderDocument";
import { ProviderDraft } from "../../../provider/domain/entities/ProviderDraft";
import { CreateUploadUrlResponse } from "../../../provider/domain/services/IImageUrlService";
import { BusinessDetailsDraftDto } from "../../application/dtos/BusinessDraftDto";
import { CreateFileUploadUrlDto } from "../../application/dtos/CreateFileUploadUrlDto";
import { CreateProviderDto } from "../../application/dtos/CreateProviderDto";
import { CreateProviderResponseDto } from "../../application/dtos/CreateProviderResponseDto";
import { DocumentUploadDTO } from "../../application/dtos/DocumentUploadDto";
import { PROV_APP_MESSAGES } from "../constants/responseMessages";

export class ProviderApplicationController {
    constructor(
        private readonly createProviderUsecase: IUsecase<CreateProviderDto, CreateProviderResponseDto>,
        private readonly uploadDocumentUsecase: IUsecase<DocumentUploadDTO, ProviderDocument>,
        private readonly uploadBusinessDetailsDraftUsecase: IUsecase<
            BusinessDetailsDraftDto,
            ProviderDraft | null
        >,
        private readonly createFileUploadUrlUsecase: IUsecase<
            CreateFileUploadUrlDto,
            CreateUploadUrlResponse
        >,
        private readonly getProviderDraftUsecase: IUsecase<CreateProviderDto, ProviderDraft>,
        private readonly getProviderUsecase: IUsecase<GetProviderDto, Provider | null>,
        private readonly getAllCategoriesUsecase: IUsecase<
            GetCategoriesDTO,
            PaginatedResult<CategoryResponseDTO>
        >,
        private readonly getImageDisplayUrlUsecase: IUsecase<string, string | null>,
        private readonly updateProviderUsecase: IUsecase<UpdateProviderDto, Provider>
    ) {}

    createProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const data: CreateProviderDto = req.body;
            const responseData = await this.createProviderUsecase.execute(data);
            ResponseHandler.success(
                res,
                HttpStatus.CREATED,
                PROV_APP_MESSAGES.APPLICATION_SUCCESS,
                responseData
            );
        } catch (error) {
            next(error);
        }
    };

    uploadDocument = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const data: DocumentUploadDTO = req.body;
            const document = await this.uploadDocumentUsecase.execute(data);
            ResponseHandler.success(res, HttpStatus.OK, PROV_APP_MESSAGES.DOCUMENT_UPLOADED, document);
        } catch (error) {
            next(error);
        }
    };

    uploadDraft = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const data: BusinessDetailsDraftDto = req.body;
            const providerDraft = await this.uploadBusinessDetailsDraftUsecase.execute(data);
            ResponseHandler.success(res, HttpStatus.OK, PROV_APP_MESSAGES.DRAFT_UPDATED, providerDraft);
        } catch (error) {
            next(error);
        }
    };

    createUploadUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { fileName, fileType } = req.body;
            if (!fileName || !fileType) {
                ResponseHandler.error(
                    res,
                    HttpStatus.BAD_REQUEST,
                    PROV_APP_MESSAGES.PROVIDE_REQUIED_FIELDS
                );
                return;
            }
            const data = await this.createFileUploadUrlUsecase.execute({ fileName, fileType });
            ResponseHandler.success(res, HttpStatus.OK, PROV_APP_MESSAGES.FILE_UPLOAD_URL, data);
        } catch (error) {
            next(error);
        }
    };

    getProviderDraft = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.body) {
                ResponseHandler.error(
                    res,
                    HttpStatus.BAD_REQUEST,
                    PROV_APP_MESSAGES.PROVIDE_ALL_FIELDS
                );
                return;
            }

            const responseData = await this.getProviderDraftUsecase.execute(req.body);
            console.log("Provider draft : ", responseData);
            ResponseHandler.success(
                res,
                HttpStatus.OK,
                PROV_APP_MESSAGES.APPLICATION_SUCCESS,
                responseData
            );
        } catch (error) {
            next(error);
        }
    };

    getProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            const responseData = await this.getProviderUsecase.execute({ id });
            ResponseHandler.success(res, HttpStatus.OK, PROV_APP_MESSAGES.GET_PROVIDER, responseData);
        } catch (error) {
            next(error);
        }
    };

    getAllCategories = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const inputData: GetCategoriesDTO = {
                page: req.query.page ? Number(req.query.page) : 1,
                limit: req.query.limit ? Number(req.query.limit) : 10,
                search: req.query.search ? String(req.query.search) : undefined,
                status: req.query.status ? (String(req.query.status) as CategoryStatus) : undefined,
            };

            const responseData = await this.getAllCategoriesUsecase.execute(inputData);
            ResponseHandler.success(
                res,
                HttpStatus.OK,
                PROV_APP_MESSAGES.GET_CATEGORIES,
                responseData
            );
        } catch (error) {
            next(error);
        }
    };

    getDisplayUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.body.key) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, PROV_APP_MESSAGES.REQUIRE_KEY);
                return;
            }

            const url = await this.getImageDisplayUrlUsecase.execute(req.body.key);
            if (!url) {
                ResponseHandler.error(res, HttpStatus.NOT_FOUND, PROV_APP_MESSAGES.INVALID_KEY);
                return;
            }
            ResponseHandler.success(res, HttpStatus.OK, PROV_APP_MESSAGES.DISPLAY_IMAGE, url);
        } catch (error) {
            next(error);
        }
    };

    updateProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }
            const payload: UpdateProviderDto = {
                ...req.body,
                actorUserId,
            };
            const provider = await this.updateProviderUsecase.execute(payload);
            ResponseHandler.success(res, HttpStatus.OK, PROV_APP_MESSAGES.PROVIDER_UPDATED, provider);
        } catch (error) {
            next(error);
        }
    };
}
