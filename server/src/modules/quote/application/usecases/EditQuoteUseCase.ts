import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { EditQuoteDto } from "../dtos/EditQuoteDto";
import { Quote } from "../../domain/entities/Quote";
import { IQuoteRepository } from "../../domain/interfaces/IQuoteRepository";
import { QuoteStatus } from "../../domain/enums/QuoteStatus";
import { IServiceRequestRepository } from "../../../service-request/domain/repositories/IServiceRequestRepository";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { OrderStatusEvent, QuoteSyncEvent } from "../../../../shared/events/EventPayloads";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { extractEntityId, resolveProviderUserId } from "../../../order/application/utils/orderActorHelpers";

export class EditQuoteUseCase implements IUsecase<EditQuoteDto, Quote> {
    constructor(
        private quoteRepository: IQuoteRepository,
        private readonly serviceRequestRepository?: IServiceRequestRepository,
        private readonly eventBus?: IEventBus,
        private readonly providerRepository?: IProviderRepository
    ) { }

    async execute(dto: EditQuoteDto): Promise<Quote> {
        const existingQuote = await this.quoteRepository.findById(dto.id);

        if (!existingQuote) {
            throw new Error("Quote not found");
        }

        const existingProviderId = extractEntityId(existingQuote.providerId);
        let isAuthorized = existingProviderId === dto.providerId;

        // Support both canonical Provider._id and legacy User._id stored on existing quotes
        if (!isAuthorized && this.providerRepository && dto.providerId) {
            const actorProvider =
                (await this.providerRepository.findById(dto.providerId)) ||
                (await this.providerRepository.findByUserId?.(dto.providerId));
            if (
                actorProvider &&
                (existingProviderId === actorProvider.id ||
                    existingProviderId === actorProvider.userId?.toString())
            ) {
                isAuthorized = true;
            }
        }

        if (!isAuthorized) {
            throw new Error("Not authorized to edit this quote");
        }

        if (existingQuote.status !== QuoteStatus.PENDING) {
            throw new Error("Only pending quotes can be edited");
        }

        const { id, providerId, ...updateData } = dto;

        const updatedQuote = await this.quoteRepository.update(id, updateData);
        if (!updatedQuote) {
            throw new Error("Failed to update quote");
        }

        const requestId = extractEntityId(updatedQuote.requestId);
        const providerUserId = await resolveProviderUserId(updatedQuote.providerId);
        const serviceRequest = requestId && this.serviceRequestRepository
            ? await this.serviceRequestRepository.findById(requestId)
            : null;
        const customerUserId = extractEntityId(serviceRequest?.userId ?? (updatedQuote.requestId as any)?.userId);
        const userIds = [customerUserId, providerUserId].filter((uid): uid is string => Boolean(uid));

        if (requestId && userIds.length > 0) {
            this.eventBus?.publish<QuoteSyncEvent>(
                EVENT_TYPES.QUOTE_SYNC,
                {
                    userIds,
                    action: "UPDATED",
                    requestId,
                    quoteId: updatedQuote.id,
                    status: updatedQuote.status,
                }
            );
        }

        if (customerUserId && requestId) {
            const titleSuffix = serviceRequest?.title ? ` for "${serviceRequest.title}"` : "";
            this.eventBus?.publish<OrderStatusEvent>(
                EVENT_TYPES.ORDER_STATUS_EVENT,
                {
                    userId: customerUserId,
                    recipientRole: UserRole.USER,
                    type: "QUOTE_UPDATED",
                    status: "Quote updated",
                    title: "Quote updated",
                    message: `A provider updated their quote to ₹${updatedQuote.estimatedTotal}${titleSuffix}.`,
                    data: {
                        requestId,
                        quoteId: updatedQuote.id,
                    },
                }
            );
        }

        return updatedQuote;
    }
}
