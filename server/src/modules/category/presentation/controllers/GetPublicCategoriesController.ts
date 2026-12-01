import { Request, Response, NextFunction } from "express";
import { GetPublicCategoriesUsecase } from "../../application/usecases/GetPublicCategoriesUsecase";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";

export class GetPublicCategoriesController {
    constructor(
        private readonly getPublicCategoriesUsecase: GetPublicCategoriesUsecase
    ) {}

    handle = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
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
