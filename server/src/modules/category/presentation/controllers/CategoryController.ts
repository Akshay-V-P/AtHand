import { Request, Response, NextFunction } from "express";
import { GetActiveCategoriesDropdownUsecase } from "../../application/usecases/GetActiveCategoriesDropdownUsecase";
import { GetPublicCategoriesUsecase } from "../../application/usecases/GetPublicCategoriesUsecase";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";

export class CategoryController {
    constructor(
        private readonly getActiveCategoriesDropdownUsecase: GetActiveCategoriesDropdownUsecase,
        private readonly getPublicCategoriesUsecase: GetPublicCategoriesUsecase
    ) {}

    getAllActiveDropdown = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const categories = await this.getActiveCategoriesDropdownUsecase.execute();
            ResponseHandler.success(res, HttpStatus.OK, "Active categories retrieved successfully", categories);
        } catch (error) {
            next(error);
        }
    };

    getPublicCategories = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const categories = await this.getPublicCategoriesUsecase.execute();
            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Public categories retrieved successfully",
                categories
            );
        } catch (error) {
            next(error);
        }
    };
}
