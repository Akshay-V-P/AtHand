import { OrderRepository } from "../../infrastructure/database/repositories/OrderRepository";
import { IOrder, IWorkProofPhoto } from "../../domain/entities/OrderEntity";
import { OrderStatus } from "../../domain/enums/OrderStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import mongoose from "mongoose";
import ProviderModel from "../../../provider/infrastructure/database/models/ProviderModel";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { OrderStatusEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { extractEntityId, publishOrderSync } from "../utils/orderActorHelpers";

export class CompleteRepairUseCase {
    constructor(
        private orderRepository: OrderRepository,
        private readonly eventBus: IEventBus,
        private readonly providerRepository?: IProviderRepository
    ) { }

    async execute(data: {
        orderId: string;
        providerUserId: string;
        notes?: string;
        workProofPhotos?: IWorkProofPhoto[];
    }): Promise<IOrder> {
        const order = await this.orderRepository.findById(data.orderId);
        if (!order) throw new AppError("Order not found", HttpStatus.NOT_FOUND);

        const providerUserId = (order.providerId as any)?.userId?.toString() ||
            (order.providerId as any)?._id?.toString() ||
            order.providerId?.toString();

        const rawProvId = (order.providerId as any)?._id?.toString() || order.providerId?.toString();
        let isAuthorized = providerUserId === data.providerUserId;
        if (!isAuthorized && rawProvId && this.providerRepository) {
            const matchedProvider = await this.providerRepository.findById(rawProvId);
            if (matchedProvider && matchedProvider.userId?.toString() === data.providerUserId) {
                isAuthorized = true;
            }
        }
        if (!isAuthorized && rawProvId && mongoose.Types.ObjectId.isValid(rawProvId) && mongoose.connection.readyState === 1) {
            isAuthorized = Boolean(await ProviderModel.exists({ _id: rawProvId, userId: data.providerUserId }));
        }

        if (!isAuthorized) {
            throw new AppError("Unauthorized: Only the assigned technician can mark repair completed", HttpStatus.FORBIDDEN);
        }

        if (order.status !== OrderStatus.REPAIR_IN_PROGRESS && order.status !== OrderStatus.IN_PROGRESS) {
            throw new AppError("Cannot complete repair: Order is not currently in progress", HttpStatus.BAD_REQUEST);
        }

        const updated = await this.orderRepository.update(data.orderId, {
            status: OrderStatus.WAITING_FOR_PAYMENT,
            completionDetails: {
                notes: data.notes || "Repair completed successfully",
                workProofPhotos: data.workProofPhotos || [],
                completedAt: new Date()
            }
        });

        console.log("User data for event",updated)

        if (!updated) throw new AppError("Failed to update repair completion", HttpStatus.INTERNAL_SERVER_ERROR);
        const customerUserId = extractEntityId(updated.customerId);

        if (customerUserId) {
            this.eventBus.publish<OrderStatusEvent>(
                EVENT_TYPES.ORDER_STATUS_EVENT,
                {
                    status: "Completed",
                    orderNumber: updated.orderNumber,
                    userId: customerUserId,
                    recipientRole: UserRole.USER,
                    title: "Repair completed",
                    message: `Repair for order #${updated.orderNumber} is complete and awaiting payment.`,
                    data: { orderId: updated.id, orderNumber: updated.orderNumber },
                }
            );
        }
        await publishOrderSync(this.eventBus, updated, "UPDATED");
        return updated;
    }
}
