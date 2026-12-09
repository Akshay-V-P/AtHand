import { Router } from "express";
import { AuthMiddleware } from "../../auth/presentation/middlewares/AuthMiddleware";
import { FavoriteController } from "./controllers/FavoriteController";

export const createFavoriteRoutes = (
    controller: FavoriteController,
    authMiddleware: AuthMiddleware
): Router => {
    const router = Router();

    router.use(authMiddleware.execute);

    router.get("/", controller.getFavoriteProviders);
    router.get("/ids", controller.getFavoriteIds);
    router.post("/:providerId/toggle", controller.toggleFavorite);

    return router;
};
