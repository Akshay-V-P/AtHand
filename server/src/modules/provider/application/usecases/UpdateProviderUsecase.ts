import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { ConflictError } from "../../../../shared/errors/ConflictError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { Provider } from "../../domain/entities/Provider";
import { IProviderRepository } from "../../domain/repositories/IProviderRepository";
import { UpdateProviderDto } from "../dtos/UpdateProviderDto";

export class UpdateProviderUsecase implements IUsecase<UpdateProviderDto, Provider> {
    constructor(
        private readonly providerRepo: IProviderRepository,
    ) { }

    async execute(data: UpdateProviderDto): Promise<Provider> {
        const existing = await this.providerRepo.findById(data.id);
        if (!existing) throw new NotFoundError("Provider not found");

        if (data.updateData.email && data.updateData.email !== existing.email) {
            const duplicate = await this.providerRepo.findByEmail(data.updateData.email);
            if (duplicate && duplicate.id !== existing.id) {
                throw new ConflictError("Email is already in use by another provider");
            }
        }

        if (
            data.updateData.serviceRadius !== undefined &&
            (data.updateData.serviceRadius < 1 || data.updateData.serviceRadius > 30)
        ) {
            throw new BadRequestError("Service radius must be between 1 and 30 km");
        }

        const provider = await this.providerRepo.update(data.id, data.updateData);
        if (!provider) throw new NotFoundError("Provider not found");
        return provider;
    }
}
