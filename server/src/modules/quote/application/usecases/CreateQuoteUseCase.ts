import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { CreateQuoteDto } from "../dtos/CreateQuoteDto";
import { Quote } from "../../domain/entities/Quote";
import { IQuoteRepository } from "../../domain/interfaces/IQuoteRepository";
import { QuoteStatus } from "../../domain/enums/QuoteStatus";
import { IServiceRequestRepository } from "../../../service-request/domain/repositories/IServiceRequestRepository";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { UnauthorizedError } from "../../../../shared/errors/UnauthorizedError";
import { ServiceRequestStatus } from "../../../service-request/domain/enums/ServiceRequestStatus";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { OrderStatusEvent, QuoteSyncEvent } from "../../../../shared/events/EventPayloads";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { extractEntityId, resolveProviderUserId } from "../../../order/application/utils/orderActorHelpers";

export class CreateQuoteUseCase implements IUsecase<CreateQuoteDto, Quote> {
    constructor(
        private quoteRepository: IQuoteRepository,
        private serviceRequestRepository: IServiceRequestRepository,
        private providerRepository: IProviderRepository,
        private readonly eventBus?: IEventBus
    ) { }

    async execute(dto: CreateQuoteDto): Promise<Quote> {
        const serviceRequest = await this.serviceRequestRepository.findById(dto.requestId);
        if (!serviceRequest) {
            throw new NotFoundError("Service request not found");
        }

        if (
            serviceRequest.status !== ServiceRequestStatus.OPEN &&
            serviceRequest.status !== ServiceRequestStatus.QUOTING
        ) {
            throw new BadRequestError("This service request is no longer accepting quotes");
        }

        const isOnsiteRequest =
            serviceRequest.serviceMode === "ONSITE" ||
            (!serviceRequest.serviceMode && serviceRequest.onSite === true);

        const provider =
            (await this.providerRepository.findById(dto.providerId)) ||
            (await this.providerRepository.findByUserId(dto.providerId));

        if (!provider) {
            throw new NotFoundError("Provider profile not found");
        }

        if (isOnsiteRequest && (!provider.offersOnsite || !(provider.travelFee > 0))) {
            throw new BadRequestError(
                "Please enable onsite services and configure a valid onsite travel fee in Provider Account settings before quoting on onsite requests."
            );
        }

        const canonicalProviderId = provider.id || dto.providerId;

        if (serviceRequest.providerId) {
            const targetProviderId = serviceRequest.providerId.toString();
            const isTargetProvider =
                targetProviderId === dto.providerId.toString() ||
                targetProviderId === canonicalProviderId.toString() ||
                targetProviderId === provider.userId?.toString();

            if (!isTargetProvider) {
                throw new UnauthorizedError("This service request was sent exclusively to another provider");
            }
        }

        const quote = new Quote(
            dto.requestId,
            canonicalProviderId,
            dto.estimatedTotal,
            dto.laborCost,
            dto.partsCost,
            dto.estimatedRepairTime,
            dto.technicalNotes,
            QuoteStatus.PENDING,
            dto.includeWarrenty
        );

        const savedQuote = await this.quoteRepository.create(quote);

        const customerUserId = extractEntityId(serviceRequest.userId);
        const providerUserId = await resolveProviderUserId(savedQuote.providerId);
        const userIds = [customerUserId, providerUserId].filter((id): id is string => Boolean(id));

        if (userIds.length > 0) {
            this.eventBus?.publish<QuoteSyncEvent>(
                EVENT_TYPES.QUOTE_SYNC,
                {
                    userIds,
                    action: "CREATED",
                    requestId: dto.requestId,
                    quoteId: savedQuote.id,
                    status: savedQuote.status,
                }
            );
        }

        if (customerUserId) {
            this.eventBus?.publish<OrderStatusEvent>(
                EVENT_TYPES.ORDER_STATUS_EVENT,
                {
                    userId: customerUserId,
                    recipientRole: UserRole.USER,
                    type: "QUOTE_RECEIVED",
                    status: "Quote received",
                    title: "New quote received",
                    message: `You received a new quote of ₹${savedQuote.estimatedTotal} for "${serviceRequest.title}".`,
                    data: {
                        requestId: dto.requestId,
                        quoteId: savedQuote.id,
                    },
                }
            );
        }

        return savedQuote;
    }
}
