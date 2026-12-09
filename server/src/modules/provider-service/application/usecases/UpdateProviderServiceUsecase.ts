import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { ProviderService } from "../../domain/entities/ProviderService";
import { IProviderServiceRepository } from "../../domain/repositories/IProviderServiceRepository";
import { UpdateProviderServiceDTO } from "../dtos/ProviderServiceDTOs";

export class UpdateProviderServiceUsecase {
    constructor(
        private providerServiceRepository: IProviderServiceRepository,
        private providerRepository?: IProviderRepository
    ) { }

    async execute(dto: UpdateProviderServiceDTO): Promise<ProviderService | null> {
        const existingService = await this.providerServiceRepository.findById(dto.id);
        if (!existingService) return null;

        const effectiveOnSite = dto.onSite !== undefined ? dto.onSite : existingService.onSite;
        if (effectiveOnSite && this.providerRepository) {
            const provider = await this.providerRepository.findById(existingService.providerId);
            if (provider && (!provider.offersOnsite || !(provider.travelFee > 0))) {
                throw new BadRequestError(
                    "Please enable onsite services and configure a valid onsite travel fee in Provider Account settings before offering an onsite service."
                );
            }
        }

        const updatedService = new ProviderService(
            existingService.providerId,
            dto.categoryId || existingService.categoryId,
            dto.name || existingService.name,
            dto.description !== undefined ? dto.description : existingService.description,
            dto.media || existingService.media,
            dto.onSite !== undefined ? dto.onSite : existingService.onSite,
            dto.acceptUrgent !== undefined ? dto.acceptUrgent : existingService.acceptUrgent,
            dto.instantBooking !== undefined ? dto.instantBooking : existingService.instantBooking,
            dto.serviceRadius !== undefined ? dto.serviceRadius : existingService.serviceRadius,
            dto.startingPrice !== undefined ? dto.startingPrice : existingService.startingPrice,
            dto.pricingType || existingService.pricingType,
            dto.isAvailable !== undefined ? dto.isAvailable : existingService.isAvailable,
            existingService.status,
            existingService.id,
            existingService.blockReason
        );

        return this.providerServiceRepository.update(updatedService);
    }
}
