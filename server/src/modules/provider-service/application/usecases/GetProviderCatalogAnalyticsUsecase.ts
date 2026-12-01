import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { ProviderCatalogAnalyticsDTO } from "../dtos/ProviderServiceDTOs";
import { IProviderServiceRepository } from "../../domain/repositories/IProviderServiceRepository";

export interface GetProviderCatalogAnalyticsInput {
    userId: string;
    requestedProviderId?: string;
}

export class GetProviderCatalogAnalyticsUsecase {
    constructor(
        private readonly providerServiceRepository: IProviderServiceRepository,
        private readonly providerRepository: IProviderRepository
    ) {}

    async execute(
        input: GetProviderCatalogAnalyticsInput
    ): Promise<ProviderCatalogAnalyticsDTO> {
        const provider = await this.providerRepository.findByUserId(input.userId);
        if (!provider || !provider.id) {
            throw new AppError("Provider profile not found", HttpStatus.NOT_FOUND);
        }

        if (
            input.requestedProviderId &&
            input.requestedProviderId !== provider.id
        ) {
            throw new AppError(
                "You do not have permission to view another provider's analytics",
                HttpStatus.FORBIDDEN
            );
        }

        return this.providerServiceRepository.getCatalogAnalytics(provider.id);
    }
}
