import {
    ICommissionLedgerRepository,
    PaginatedTopProvidersResult,
    TopProvidersFilter,
} from "../../domain/interfaces/ICommissionLedgerRepository";

/**
 * Retrieves paginated top providers ranked by earnings, commission, volume, or order count.
 */
export class GetTopProvidersUseCase {
    constructor(private readonly commissionLedgerRepository: ICommissionLedgerRepository) {}

    async execute(filter: TopProvidersFilter): Promise<PaginatedTopProvidersResult> {
        const page = Math.max(1, filter.page || 1);
        const limit = Math.max(1, Math.min(50, filter.limit || 10));

        return await this.commissionLedgerRepository.getTopProviders({
            ...filter,
            page,
            limit,
        });
    }
}
