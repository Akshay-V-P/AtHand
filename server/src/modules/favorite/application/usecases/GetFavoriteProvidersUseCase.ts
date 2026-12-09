import { FavoriteProviderSummary } from "../../domain/entities/Favorite";
import { IFavoriteRepository } from "../../domain/repositories/IFavoriteRepository";

export class GetFavoriteProvidersUseCase {
    constructor(private readonly favoriteRepository: IFavoriteRepository) {}

    async execute(userId: string): Promise<FavoriteProviderSummary[]> {
        return this.favoriteRepository.findFavoriteProvidersByUserId(userId);
    }
}
