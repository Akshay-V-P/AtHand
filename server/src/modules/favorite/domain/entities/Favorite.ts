export interface Favorite {
    id?: string;
    userId: string;
    providerId: string;
    createdAt?: Date;
}

export interface FavoriteProviderSummary {
    id: string;
    favoriteId: string;
    businessName: string;
    contactPerson?: string;
    categoryName: string;
    location: {
        city?: string;
        district?: string;
        state?: string;
    };
    averageRating: number;
    totalReviews: number;
    completedJobs: number;
    experience: number;
    status: string;
    profilePhotoUrl: string | null;
    serviceNames: string[];
    startingPrice: number | null;
    favoritedAt: string;
}
