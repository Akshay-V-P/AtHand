import { AddressRepository } from "./infrastructure/database/repositories/AddressRepository";
import { AddAddressUsecase } from "./application/usecases/AddAddressUsecase";
import { GetAddressesUsecase } from "./application/usecases/GetAddressesUsecase";
import { UpdateAddressUsecase } from "./application/usecases/UpdateAddressUsecase";
import { DeleteAddressUsecase } from "./application/usecases/DeleteAddressUsecase";
import { AddressController } from "./presentation/controllers/AddressController";
import { createAddressRoutes } from "./presentation/routes/address.routes";
import { authMiddleware } from "../auth/container";

const addressRepository = new AddressRepository();

const addAddressUsecase = new AddAddressUsecase(addressRepository);
const getAddressesUsecase = new GetAddressesUsecase(addressRepository);
const updateAddressUsecase = new UpdateAddressUsecase(addressRepository);
const deleteAddressUsecase = new DeleteAddressUsecase(addressRepository);

const addressController = new AddressController(
    addAddressUsecase,
    getAddressesUsecase,
    updateAddressUsecase,
    deleteAddressUsecase
);

export const addressRoutes = createAddressRoutes(addressController, authMiddleware);
