import {
    PopularServiceDto,
    PopularServicesFilter,
} from "../dtos/ProviderServiceDTOs";
import { IProviderServiceRepository } from "../../domain/repositories/IProviderServiceRepository";

/**
 * Fetches popular active services ranked by provider completed jobs, rating, and proximity.
 * When geolocation with a radius yields zero matches, gracefully falls back to platform-wide
 * popular services so the customer homepage remains populated.
 */
export class GetPopularServicesUsecase {
    constructor(private readonly providerServiceRepository: IProviderServiceRepository) {}

    async execute(filter: PopularServicesFilter): Promise<PopularServiceDto[]> {
        const limit = Math.max(1, Math.min(20, filter.limit || 8));
        const normalized: PopularServicesFilter = {
            ...filter,
            limit,
        };

        const results = await this.providerServiceRepository.findPopularServices(normalized);

        if (
            results.length === 0 &&
            normalized.lat != null &&
            normalized.lng != null &&
            normalized.radiusKm
        ) {
            return await this.providerServiceRepository.findPopularServices({
                ...normalized,
                radiusKm: undefined,
            });
        }

        return results;
    }
}
