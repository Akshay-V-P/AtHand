import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { GetFavoriteIdsUseCase } from "../../application/usecases/GetFavoriteIdsUseCase";
import { GetFavoriteProvidersUseCase } from "../../application/usecases/GetFavoriteProvidersUseCase";
import { ToggleFavoriteUseCase } from "../../application/usecases/ToggleFavoriteUseCase";

export class FavoriteController {
    constructor(
        private readonly toggleFavoriteUseCase: ToggleFavoriteUseCase,
        private readonly getFavoriteIdsUseCase: GetFavoriteIdsUseCase,
        private readonly getFavoriteProvidersUseCase: GetFavoriteProvidersUseCase
    ) {}

    toggleFavorite = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);
            }

            const providerId = String(req.params.providerId || "");
            const result = await this.toggleFavoriteUseCase.execute({ userId, providerId });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                result.isFavorite ? "Provider added to favorites" : "Provider removed from favorites",
                result
            );
        } catch (error) {
            next(error);
        }
    };

    getFavoriteIds = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);
            }

            const ids = await this.getFavoriteIdsUseCase.execute(userId);
            ResponseHandler.success(res, HttpStatus.OK, "Favorite provider IDs retrieved", ids);
        } catch (error) {
            next(error);
        }
    };

    getFavoriteProviders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                throw new AppError("Unauthorized", HttpStatus.UNAUTHORIZED);
            }

            const providers = await this.getFavoriteProvidersUseCase.execute(userId);
            ResponseHandler.success(res, HttpStatus.OK, "Favorite providers retrieved", providers);
        } catch (error) {
            next(error);
        }
    };
}
