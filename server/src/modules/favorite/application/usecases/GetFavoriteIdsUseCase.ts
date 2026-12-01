import { IFavoriteRepository } from "../../domain/repositories/IFavoriteRepository";

export class GetFavoriteIdsUseCase {
    constructor(private readonly favoriteRepository: IFavoriteRepository) {}

    async execute(userId: string): Promise<string[]> {
        return this.favoriteRepository.findProviderIdsByUserId(userId);
    }
}
