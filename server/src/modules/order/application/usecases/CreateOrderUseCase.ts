import { IOrder, WorkStage } from "../../domain/entities/OrderEntity";
import { OrderRepository } from "../../infrastructure/database/repositories/OrderRepository";
import { IQuoteRepository } from "../../../quote/domain/interfaces/IQuoteRepository";
import { IServiceRequestRepository } from "../../../service-request/domain/repositories/IServiceRequestRepository";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { QuoteStatus } from "../../../quote/domain/enums/QuoteStatus";
import { ServiceRequestStatus } from "../../../service-request/domain/enums/ServiceRequestStatus";
import { OrderStatus } from "../../domain/enums/OrderStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ServiceMode } from "../../../../shared/enums/ServiceMode";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { OrderStatusEvent, QuoteSyncEvent, ServiceRequestSyncEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { publishOrderSync, resolveProviderUserId, resolveProviderUserIds } from "../utils/orderActorHelpers";

export class CreateOrderUseCase {
    constructor(
        private orderRepository: OrderRepository,
        private quoteRepository: IQuoteRepository,
        private serviceRequestRepository: IServiceRequestRepository,
        private readonly eventBus?: IEventBus,
        private readonly providerRepository?: IProviderRepository
    ) { }

    async execute(data: {
        customerId: string;
        quoteId: string;
        appointmentDate?: Date;
        timeSlot?: string;
        accessInstructions?: string;
    }): Promise<IOrder> {
        const quote = await this.quoteRepository.findById(data.quoteId);
        if (!quote) throw new AppError('Quote not found', HttpStatus.NOT_FOUND);

        
        const existingOrder = await this.orderRepository.findByRequestId(quote.requestId);
        if (existingOrder) {
            throw new AppError('An order has already been created for this service request', HttpStatus.BAD_REQUEST);
        }

        
        const serviceRequest = await this.serviceRequestRepository.findById(quote.requestId);
        if (!serviceRequest) throw new AppError('Service request not found', HttpStatus.NOT_FOUND);

        if (serviceRequest.userId.toString() !== data.customerId.toString()) {
            throw new AppError('Unauthorized to accept this quote', HttpStatus.FORBIDDEN);
        }

        if (serviceRequest.status !== ServiceRequestStatus.QUOTING && serviceRequest.status !== ServiceRequestStatus.OPEN) {
            throw new AppError('Service request is not open for quoting', HttpStatus.BAD_REQUEST);
        }

       
        const mode = (serviceRequest as any).serviceMode ||
            ((quote as any).serviceMode) ||
            (serviceRequest.onSite ? ServiceMode.ONSITE : ServiceMode.WORKSHOP);

        const rawProviderId = (quote.providerId as any)?._id?.toString() || quote.providerId.toString();
        let canonicalProviderId = rawProviderId;
        let travelApplicable = false;
        let snapshottedTravelFee = 0;

        let resolvedProvider = null;
        if (this.providerRepository) {
            resolvedProvider =
                (await this.providerRepository.findById(rawProviderId)) ||
                (await this.providerRepository.findByUserId?.(rawProviderId)) ||
                null;
            if (resolvedProvider?.id) {
                canonicalProviderId = resolvedProvider.id;
            }
        }

        if (mode === ServiceMode.ONSITE) {
            travelApplicable = true;
            if (this.providerRepository) {
                if (!resolvedProvider) {
                    throw new AppError("Provider not found", HttpStatus.NOT_FOUND);
                }
                if (!resolvedProvider.offersOnsite || !(resolvedProvider.travelFee > 0)) {
                    throw new AppError(
                        "Provider has not configured a valid onsite travel fee for onsite bookings",
                        HttpStatus.BAD_REQUEST
                    );
                }
                snapshottedTravelFee = Math.round(resolvedProvider.travelFee * 100) / 100;
            } else if (typeof (quote.providerId as any)?.travelFee === "number") {
                snapshottedTravelFee = Math.round((quote.providerId as any).travelFee * 100) / 100;
            }
        }

        const requiresTravelPayment = travelApplicable && snapshottedTravelFee > 0;
        const initialOrderStatus = requiresTravelPayment
            ? OrderStatus.TRAVEL_FEE_PENDING
            : OrderStatus.ACCEPTED;

        // Mark quotes and service request only after validating provider onsite configuration
        const allQuotes = await this.quoteRepository.findByRequestId(quote.requestId);
        const updatePromises = allQuotes.map(q => {
            if (q.id === data.quoteId) {
                return this.quoteRepository.update(q.id!, { status: QuoteStatus.ACCEPTED });
            } else {
                return this.quoteRepository.update(q.id!, { status: QuoteStatus.REJECTED });
            }
        });
        await Promise.all(updatePromises);

        await this.serviceRequestRepository.update(quote.requestId, { status: ServiceRequestStatus.QUOTE_ACCEPTED });

        const scheduledDate = data.appointmentDate || serviceRequest.preferredDate || new Date();
        const timeSlot = data.timeSlot || serviceRequest.preferredTimeSlot || "Morning (10:00 AM - 1:00 PM)";

        const orderNumber = `REP-${Math.floor(1000 + Math.random() * 9000)}`;

        
        const newOrder = await this.orderRepository.create({
            orderNumber,
            requestId: quote.requestId,
            quoteId: quote.id,
            providerId: canonicalProviderId,
            customerId: data.customerId,
            serviceMode: mode,
            initialQuoteAmount: quote.estimatedTotal,
            finalAmount: quote.estimatedTotal,
            isAmountRevised: false,
            status: initialOrderStatus,
            workStage:WorkStage.IN_TRANSIT,
            repairEstimate: {
                items: [
                    { title: 'Parts & Components', amount: quote.partsCost || 0, type: 'PARTS' },
                    { title: 'Labor & Service', amount: quote.laborCost || 0, type: 'SERVICE' }
                ],
                laborCost: quote.laborCost || 0,
                partsCost: quote.partsCost || 0,
                otherCharges: 0,
                totalAmount: quote.estimatedTotal,
                estimatedRepairTime: quote.estimatedRepairTime,
                warranty: quote.includeWarrenty ? '90-day parts and labor warranty' : undefined,
                notes: quote.technicalNotes,
                status: 'APPROVED',
                submittedAt: new Date(),
                decidedAt: new Date()
            },
            appointment: {
                scheduledDate,
                timeSlot,
                serviceAddress: serviceRequest.address,
                accessInstructions: data.accessInstructions || "",
                confirmedAt: new Date()
            },
            payment: {
                diagnosisFee: 0,
                totalAmount: quote.estimatedTotal,
                status: 'PENDING',
                paymentMethod: 'ONLINE'
            },
            charges: {
                travel: {
                    applicable: travelApplicable,
                    amount: snapshottedTravelFee,
                    paymentStatus: requiresTravelPayment ? 'PENDING' : 'NOT_REQUIRED',
                },
                diagnostic: {
                    performed: false,
                    fee: 0,
                    status: 'NOT_REQUIRED',
                }
            }
        });

        const providerUserId = await resolveProviderUserId(newOrder.providerId);
        if (providerUserId) {
            this.eventBus?.publish<OrderStatusEvent>(
                EVENT_TYPES.ORDER_STATUS_EVENT,
                {
                    userId: providerUserId,
                    recipientRole: UserRole.PROVIDER,
                    status: requiresTravelPayment ? "Travel fee pending" : "Quote accepted",
                    orderNumber: newOrder.orderNumber,
                    title: requiresTravelPayment ? "Onsite booking awaiting travel fee" : "New order assigned",
                    message: requiresTravelPayment
                        ? `Customer accepted your quote for order #${newOrder.orderNumber}. Onsite visit will confirm once the ₹${snapshottedTravelFee} travel fee is paid.`
                        : `Your quote for order #${newOrder.orderNumber} was accepted by the customer.`,
                    data: { orderId: newOrder.id, orderNumber: newOrder.orderNumber },
                }
            );
        }

        await publishOrderSync(this.eventBus, newOrder, "CREATED", ServiceRequestStatus.QUOTE_ACCEPTED);

        const quotedProviderUserIds = await resolveProviderUserIds(
            allQuotes.map((q) => q.providerId)
        );
        const quoteAudience = Array.from(
            new Set([data.customerId.toString(), ...quotedProviderUserIds])
        );
        if (quoteAudience.length > 0) {
            this.eventBus?.publish<QuoteSyncEvent>(
                EVENT_TYPES.QUOTE_SYNC,
                {
                    userIds: quoteAudience,
                    action: "ACCEPTED",
                    requestId: quote.requestId,
                    quoteId: quote.id,
                    status: QuoteStatus.ACCEPTED,
                }
            );
            this.eventBus?.publish<ServiceRequestSyncEvent>(
                EVENT_TYPES.SERVICE_REQUEST_SYNC,
                {
                    userIds: quoteAudience,
                    action: "UPDATED",
                    requestId: quote.requestId,
                    status: ServiceRequestStatus.QUOTE_ACCEPTED,
                }
            );
        }

        return newOrder;
    }
}
