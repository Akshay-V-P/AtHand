import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { ProviderService } from "../../domain/entities/ProviderService";
import { ProviderServiceStatus } from "../../domain/enums/ProviderServiceStatus";
import { IProviderServiceRepository } from "../../domain/repositories/IProviderServiceRepository";
import { CreateProviderServiceDTO } from "../dtos/ProviderServiceDTOs";

export class CreateProviderServiceUsecase {
    constructor(
        private providerServiceRepository: IProviderServiceRepository,
        private providerRepository?: IProviderRepository
    ) { }

    async execute(dto: CreateProviderServiceDTO): Promise<ProviderService> {
        if (dto.onSite && this.providerRepository) {
            const provider = await this.providerRepository.findById(dto.providerId);
            if (!provider) {
                throw new NotFoundError("Provider not found");
            }
            if (!provider.offersOnsite || !(provider.travelFee > 0)) {
                throw new BadRequestError(
                    "Please enable onsite services and configure a valid onsite travel fee in Provider Account settings before offering an onsite service."
                );
            }
        }

        const service = new ProviderService(
            dto.providerId,
            dto.categoryId,
            dto.name,
            dto.description || "",
            dto.media || [],
            dto.onSite || false,
            dto.acceptUrgent || false,
            dto.instantBooking || false,
            dto.serviceRadius || 0,
            dto.startingPrice,
            dto.pricingType,
            dto.isAvailable !== undefined ? dto.isAvailable : true,
            ProviderServiceStatus.ACTIVE
        );

        return this.providerServiceRepository.create(service);
    }
}
