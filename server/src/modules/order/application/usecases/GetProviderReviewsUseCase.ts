import {
    OrderRepository,
    ProviderReviewFilter,
    ProviderReviewsResult,
} from "../../infrastructure/database/repositories/OrderRepository";

export class GetProviderReviewsUseCase {
    constructor(private readonly orderRepository: OrderRepository) {}

    async execute(data: {
        providerId: string;
        page?: number;
        limit?: number;
        filter?: ProviderReviewFilter;
        categoryId?: string;
    }): Promise<ProviderReviewsResult> {
        return await this.orderRepository.findProviderReviews(data.providerId, {
            page: data.page,
            limit: data.limit,
            filter: data.filter,
            categoryId: data.categoryId,
        });
    }
}
