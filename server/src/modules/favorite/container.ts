import { authMiddleware } from "../auth/container";
import { providerRepository } from "../provider/container";
import { GetFavoriteIdsUseCase } from "./application/usecases/GetFavoriteIdsUseCase";
import { GetFavoriteProvidersUseCase } from "./application/usecases/GetFavoriteProvidersUseCase";
import { ToggleFavoriteUseCase } from "./application/usecases/ToggleFavoriteUseCase";
import { FavoriteRepository } from "./infrastructure/database/repositories/FavoriteRepository";
import { FavoriteController } from "./presentation/controllers/FavoriteController";
import { createFavoriteRoutes } from "./presentation/favorite.routes";

const favoriteRepository = new FavoriteRepository();

const toggleFavoriteUseCase = new ToggleFavoriteUseCase(favoriteRepository, providerRepository);
const getFavoriteIdsUseCase = new GetFavoriteIdsUseCase(favoriteRepository);
const getFavoriteProvidersUseCase = new GetFavoriteProvidersUseCase(favoriteRepository);

const favoriteController = new FavoriteController(
    toggleFavoriteUseCase,
    getFavoriteIdsUseCase,
    getFavoriteProvidersUseCase
);

export const favoriteRoutes = createFavoriteRoutes(favoriteController, authMiddleware);
export {
    favoriteRepository,
    toggleFavoriteUseCase,
    getFavoriteIdsUseCase,
    getFavoriteProvidersUseCase,
};
