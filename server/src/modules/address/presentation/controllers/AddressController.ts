import { Request, Response, NextFunction } from "express";
import { AddAddressUsecase } from "../../application/usecases/AddAddressUsecase";
import { GetAddressesUsecase } from "../../application/usecases/GetAddressesUsecase";
import { UpdateAddressUsecase } from "../../application/usecases/UpdateAddressUsecase";
import { DeleteAddressUsecase } from "../../application/usecases/DeleteAddressUsecase";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";

export class AddressController {
    constructor(
        private readonly addAddressUsecase: AddAddressUsecase,
        private readonly getAddressesUsecase: GetAddressesUsecase,
        private readonly updateAddressUsecase: UpdateAddressUsecase,
        private readonly deleteAddressUsecase: DeleteAddressUsecase
    ) {}

    addAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id || req.body.userId;
            const addressData = { ...req.body, userId };
            const address = await this.addAddressUsecase.execute(addressData);

            ResponseHandler.success(res, HttpStatus.CREATED, "Address added successfully", address);
        } catch (error) {
            next(error);
        }
    };

    getAddresses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = (req as any).user?.id || req.body.userId || req.params.userId;
            const addresses = await this.getAddressesUsecase.execute(userId);

            ResponseHandler.success(res, HttpStatus.OK, "Addresses fetched successfully", addresses);
        } catch (error) {
            next(error);
        }
    };

    updateAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = (req as any).user?.id || req.body.userId;
            const { id } = req.params;
            const addressData = { ...req.body, id, userId };

            const updatedAddress = await this.updateAddressUsecase.execute(addressData);

            ResponseHandler.success(res, HttpStatus.OK, "Address updated successfully", updatedAddress);
        } catch (error) {
            next(error);
        }
    };

    deleteAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = (req as any).user?.id || req.body.userId || (req.query.userId as string);
            const { id } = req.params;

            await this.deleteAddressUsecase.execute(id as string, userId as string);

            ResponseHandler.success(res, HttpStatus.OK, "Address deleted successfully");
        } catch (error) {
            next(error);
        }
    };
}
