import { Favorite, FavoriteProviderSummary } from "../entities/Favorite";

export interface IFavoriteRepository {
    exists(userId: string, providerId: string): Promise<boolean>;
    add(userId: string, providerId: string): Promise<Favorite>;
    remove(userId: string, providerId: string): Promise<boolean>;
    findProviderIdsByUserId(userId: string): Promise<string[]>;
    findFavoriteProvidersByUserId(userId: string): Promise<FavoriteProviderSummary[]>;
}
