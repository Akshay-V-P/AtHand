import { IServiceRequestRepository } from "../../domain/repositories/IServiceRequestRepository";
import { ServiceRequest } from "../../domain/entities/ServiceRequest";
import { ServiceRequestStatus } from "../../domain/enums/ServiceRequestStatus";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { ServiceRequestSyncEvent } from "../../../../shared/events/EventPayloads";
import { resolveServiceRequestAudienceUserIds } from "../../../order/application/utils/orderActorHelpers";

export class CancelServiceRequestUseCase {
    constructor(
        private serviceRequestRepository: IServiceRequestRepository,
        private readonly eventBus?: IEventBus
    ) { }

    async execute(id: string, userId: string): Promise<ServiceRequest | null> {
        const request = await this.serviceRequestRepository.findById(id);

        if (!request) {
            throw new Error("ServiceRequestNotFound");
        }

        if (request.userId !== userId) {
            throw new Error("UnauthorizedServiceRequestAccess");
        }

        if (request.status !== ServiceRequestStatus.OPEN && request.status !== ServiceRequestStatus.QUOTING) {
            throw new Error("InvalidServiceRequestStatus");
        }

        const cancelled = await this.serviceRequestRepository.update(id, { status: ServiceRequestStatus.CANCELLED });

        if (cancelled?.id) {
            const userIds = await resolveServiceRequestAudienceUserIds(cancelled);
            this.eventBus?.publish<ServiceRequestSyncEvent>(
                EVENT_TYPES.SERVICE_REQUEST_SYNC,
                {
                    userIds,
                    action: "CANCELLED",
                    requestId: cancelled.id,
                    status: cancelled.status,
                }
            );
        }

        return cancelled;
    }
}
