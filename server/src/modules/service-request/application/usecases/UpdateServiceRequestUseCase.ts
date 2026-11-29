import { IServiceRequestRepository } from "../../domain/repositories/IServiceRequestRepository";
import { UpdateServiceRequestDTO } from "../dtos/ServiceRequestDTOs";
import { ServiceRequest } from "../../domain/entities/ServiceRequest";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { ServiceRequestSyncEvent } from "../../../../shared/events/EventPayloads";
import { resolveServiceRequestAudienceUserIds } from "../../../order/application/utils/orderActorHelpers";

export class UpdateServiceRequestUseCase {
    constructor(
        private serviceRequestRepository: IServiceRequestRepository,
        private readonly eventBus?: IEventBus
    ) { }

    async execute(dto: UpdateServiceRequestDTO, userId: string): Promise<ServiceRequest | null> {
        const request = await this.serviceRequestRepository.findById(dto.id);

        if (!request) {
            throw new Error("ServiceRequestNotFound");
        }

        if (request.userId !== userId) {
            throw new Error("UnauthorizedServiceRequestAccess");
        }

       
        if (request.status !== "OPEN") {
            throw new Error("InvalidServiceRequestStatus");
        }

        
        const updates: any = {};
        if (dto.title) updates.title = dto.title;
        if (dto.description) updates.description = dto.description;
        if (dto.urgency) updates.urgency = dto.urgency;
        if (dto.media) updates.media = dto.media;
        if (dto.preferredDate) updates.preferredDate = dto.preferredDate;
        if (dto.preferredTimeSlot) updates.preferredTimeSlot = dto.preferredTimeSlot;

        const updated = await this.serviceRequestRepository.update(dto.id, updates);

        if (updated?.id) {
            const userIds = await resolveServiceRequestAudienceUserIds(updated);
            this.eventBus?.publish<ServiceRequestSyncEvent>(
                EVENT_TYPES.SERVICE_REQUEST_SYNC,
                {
                    userIds,
                    action: "UPDATED",
                    requestId: updated.id,
                    status: updated.status,
                }
            );
        }

        return updated;
    }
}
