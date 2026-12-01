import mongoose from "mongoose";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { ProviderStatus } from "../../../provider/domain/enums/ProviderStatus";
import { IFavoriteRepository } from "../../domain/repositories/IFavoriteRepository";

export interface ToggleFavoriteInput {
    userId: string;
    providerId: string;
}

export interface ToggleFavoriteResult {
    providerId: string;
    isFavorite: boolean;
}

/**
 * Toggles a provider in the authenticated user's favorites list.
 */
export class ToggleFavoriteUseCase {
    constructor(
        private readonly favoriteRepository: IFavoriteRepository,
        private readonly providerRepository: IProviderRepository
    ) {}

    async execute(input: ToggleFavoriteInput): Promise<ToggleFavoriteResult> {
        if (!input.userId || !mongoose.Types.ObjectId.isValid(input.userId)) {
            throw new BadRequestError("Valid user ID is required");
        }
        if (!input.providerId || !mongoose.Types.ObjectId.isValid(input.providerId)) {
            throw new BadRequestError("Valid provider ID is required");
        }

        const alreadyFavorited = await this.favoriteRepository.exists(
            input.userId,
            input.providerId
        );

        if (alreadyFavorited) {
            await this.favoriteRepository.remove(input.userId, input.providerId);
            return {
                providerId: input.providerId,
                isFavorite: false,
            };
        }

        const provider = await this.providerRepository.findPublicById(input.providerId);
        if (!provider) {
            throw new NotFoundError("Provider not found");
        }

        const isPubliclyVisible =
            provider.status === ProviderStatus.ACTIVE ||
            (provider.status as string) === "APPROVED";

        if (!isPubliclyVisible) {
            throw new NotFoundError("Provider is currently unavailable");
        }

        await this.favoriteRepository.add(input.userId, input.providerId);
        return {
            providerId: input.providerId,
            isFavorite: true,
        };
    }
}
