import { Router } from "express";
import { AddressController } from "../controllers/AddressController";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";

export const createAddressRoutes = (controller: AddressController, authMiddleware: AuthMiddleware): Router => {
    const router = Router();

    router.use(authMiddleware.execute);

    router.route('/')
        .post(controller.addAddress)
        .get(controller.getAddresses);

    router.route('/:id')
        .put(controller.updateAddress)
        .delete(controller.deleteAddress);

    return router;
}
