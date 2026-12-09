import { CustomerOrdersFilterOptions, OrderRepository } from "../../infrastructure/database/repositories/OrderRepository";
import { IOrder } from "../../domain/entities/OrderEntity";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import ProviderModel from "../../../provider/infrastructure/database/models/ProviderModel";

export class GetOrderUseCase {
    constructor(private orderRepository: OrderRepository) { }

    private async verifyOrderAccess(order: IOrder, userId: string): Promise<boolean> {
        const customerId = (order.customerId as any)?._id?.toString() || order.customerId?.toString();
        const providerUserId = (order.providerId as any)?.userId?.toString() || (order.providerId as any)?._id?.toString() || order.providerId?.toString();

        if (customerId === userId || providerUserId === userId) {
            return true;
        }

        const rawProvId = (order.providerId as any)?._id?.toString() || order.providerId?.toString();
        if (rawProvId) {
            const exists = await ProviderModel.exists({ _id: rawProvId, userId });
            if (exists) return true;
        }

        return false;
    }

    async getById(orderId: string, userId: string): Promise<IOrder> {
        const order = await this.orderRepository.findById(orderId);
        if (!order) {
            throw new AppError("Order not found", HttpStatus.NOT_FOUND);
        }

        const isAuthorized = await this.verifyOrderAccess(order, userId);
        if (!isAuthorized) {
            throw new AppError("Unauthorized to view this order", HttpStatus.FORBIDDEN);
        }

        return order;
    }

    async getByRequestId(requestId: string, userId: string): Promise<IOrder | null> {
        const order = await this.orderRepository.findByRequestId(requestId);
        if (!order) return null;

        const isAuthorized = await this.verifyOrderAccess(order, userId);
        if (!isAuthorized) {
            throw new AppError("Unauthorized to view this order", HttpStatus.FORBIDDEN);
        }

        return order;
    }

    async getCustomerOrders(
        customerId: string,
        page: number = 1,
        limit: number = 20,
        options: CustomerOrdersFilterOptions = {}
    ): Promise<{ data: IOrder[], total: number }> {
        return await this.orderRepository.findByCustomerId(customerId, page, limit, options);
    }

    async getProviderOrders(providerId: string, page: number = 1, limit: number = 20, status?: string): Promise<PaginatedResult<IOrder>> {
        return await this.orderRepository.findByProviderId(providerId, page, limit, status);
    }
}
