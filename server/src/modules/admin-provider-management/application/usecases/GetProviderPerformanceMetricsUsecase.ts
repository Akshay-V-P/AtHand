import mongoose from "mongoose";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { fetchProviderPerformanceMetrics } from "../../infrastructure/database/queries/providerPerformanceMetricsQuery";
import type {
    GetProviderPerformanceMetricsDTO,
    ProviderMetricsPeriod,
    ProviderPerformanceMetricsResponseDTO,
} from "../dtos/ProviderPerformanceMetricsDTO";

const ALLOWED_PERIODS = new Set<ProviderMetricsPeriod>(["7d", "30d", "90d"]);

export class GetProviderPerformanceMetricsUsecase
    implements
        IUsecase<
            GetProviderPerformanceMetricsDTO,
            ProviderPerformanceMetricsResponseDTO
        >
{
    constructor(private readonly providerRepository: IProviderRepository) {}

    async execute(
        data: GetProviderPerformanceMetricsDTO
    ): Promise<ProviderPerformanceMetricsResponseDTO> {
        if (
            !data.providerId ||
            !mongoose.Types.ObjectId.isValid(data.providerId)
        ) {
            throw new BadRequestError("Invalid provider ID");
        }

        const period: ProviderMetricsPeriod = data.period ?? "7d";
        if (!ALLOWED_PERIODS.has(period)) {
            throw new BadRequestError(
                "Invalid period. Allowed values: 7d, 30d, 90d"
            );
        }

        let provider = await this.providerRepository.findById(data.providerId);
        if (!provider) {
            provider = await this.providerRepository.findByUserId(
                data.providerId
            );
        }
        if (!provider || !provider.id) {
            throw new NotFoundError("Provider not found");
        }

        return fetchProviderPerformanceMetrics({
            providerId: provider.id,
            providerUserId: provider.userId,
            businessName: provider.businessName,
            averageRating: Number(provider.averageRating ?? 0),
            totalReviews: Number(provider.totalReview ?? 0),
            avgResponseTime: provider.avgResponseTime || "15 Min",
            period,
        });
    }
}
