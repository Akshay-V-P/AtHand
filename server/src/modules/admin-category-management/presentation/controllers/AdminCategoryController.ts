import { NextFunction, Request, Response } from "express";
import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { CreateCategoryDTO } from "../../../category/application/dtos/CreateCategoryDTO";
import { GetCategoriesDTO } from "../../../category/application/dtos/GetCategoriesDTO";
import { UpdateCategoryDTO } from "../../../category/application/dtos/UpdateCategoryDTO";
import { GetCategoryUsecase } from "../../../category/application/usecases/GetCategoryUsecase";
import { Category } from "../../../category/domain/entities/Category";
import { CategoryStatus } from "../../../category/domain/enums/CategoryStatus";
import { ServiceCategoryResponseDTO } from "../../application/dtos/ServiceCategoryResponseDTO";
import { CATEGORY_RESPONSE } from "../constants/CATEGORY_RESPONSE";

export class AdminCategoryController {
    constructor(
        private readonly createCategoryUsecase: IUsecase<CreateCategoryDTO, Category>,
        private readonly getCategoryUsecase: GetCategoryUsecase,
        private readonly updateCategoryUsecase: IUsecase<UpdateCategoryDTO, Category>,
        private readonly getAllCategoriesUsecase: IUsecase<
            GetCategoriesDTO,
            PaginatedResult<ServiceCategoryResponseDTO>
        >,
        private readonly blockCategoryUsecase: IUsecase<string, void>,
        private readonly unblockCategoryUsecase: IUsecase<string, void>
    ) {}

    createCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const category = await this.createCategoryUsecase.execute(req.body);
            ResponseHandler.success(res, HttpStatus.OK, CATEGORY_RESPONSE.CREATE_CATEGORY, category);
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
            ResponseHandler.success(res, HttpStatus.OK, CATEGORY_RESPONSE.FETCHED_CATEGORIES, responseData);
        } catch (error) {
            next(error);
        }
    };

    getCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            const category = await this.getCategoryUsecase.execute(id);
            ResponseHandler.success(res, HttpStatus.OK, CATEGORY_RESPONSE.CATEGORY, category);
        } catch (error) {
            next(error);
        }
    };

    updateCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params;
            const category = await this.updateCategoryUsecase.execute({
                id,
                ...req.body,
                name: req.body.name || req.body.categoryName,
            });
            ResponseHandler.success(res, HttpStatus.OK, CATEGORY_RESPONSE.CATEGORY_UPDATED, category);
        } catch (error) {
            next(error);
        }
    };

    blockCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, CATEGORY_RESPONSE.PROVIDE_VALID_ID);
                return;
            }
            await this.blockCategoryUsecase.execute(id);
            ResponseHandler.success(res, HttpStatus.OK, CATEGORY_RESPONSE.STATUS_UPDATED);
        } catch (error) {
            next(error);
        }
    };

    unblockCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, CATEGORY_RESPONSE.PROVIDE_VALID_ID);
                return;
            }
            await this.unblockCategoryUsecase.execute(id);
            ResponseHandler.success(res, HttpStatus.OK, CATEGORY_RESPONSE.STATUS_UPDATED);
        } catch (error) {
            next(error);
        }
    };
}
