import crypto from "crypto";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { TicketSyncEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { TicketPriority } from "../../domain/enums/TicketPriority";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { TicketStatus } from "../../domain/enums/TicketStatus";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { ITicketReferenceResolver } from "../../domain/services/ITicketReferenceResolver";
import { CreateTicketDTO, TicketResponseDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketNotifier } from "../ports/ITicketNotifier";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class CreateTicketUseCase
    implements IUsecase<CreateTicketDTO, TicketResponseDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly referenceResolver: ITicketReferenceResolver,
        private readonly userDirectory: ITicketUserDirectory,
        private readonly notifier: ITicketNotifier,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(data: CreateTicketDTO): Promise<TicketResponseDTO> {
        const resolvedRef = await this.referenceResolver.resolveReference({
            category: data.category,
            referenceId: data.referenceId,
            reporterId: data.reporterId,
            reporterRole: data.reporterRole,
        });

        const users = await this.userDirectory.getUserSummaries(
            [data.reporterId, resolvedRef.counterpartyUserId].filter(
                (id): id is string => Boolean(id)
            )
        );
        const reporterSummary = users.get(data.reporterId);
        const reporterName =
            data.reporterRole === TicketReporterRole.PROVIDER
                ? reporterSummary?.businessName || reporterSummary?.name || "Provider"
                : reporterSummary?.name || "User";

        const randomSuffix = crypto.randomInt(10000, 99999);
        const ticketNumber = `TKT-${randomSuffix}`;

        const ticket = await this.ticketRepository.create({
            ticketNumber,
            reporterId: data.reporterId,
            reporterRole: data.reporterRole,
            category: data.category,
            referenceId: resolvedRef.referenceId,
            referenceLabel: resolvedRef.referenceLabel,
            referenceSnapshot: resolvedRef.referenceSnapshot,
            counterpartyUserId: resolvedRef.counterpartyUserId,
            includeCounterpartyInChat: false,
            subject: data.subject.trim(),
            description: data.description.trim(),
            attachments: data.attachments ?? [],
            priority: data.priority ?? TicketPriority.MEDIUM,
            status: TicketStatus.OPEN,
            activities: [
                {
                    type: "CREATED",
                    actorId: data.reporterId,
                    actorRole: data.reporterRole,
                    actorName: reporterName,
                    message: `Ticket #${ticketNumber} created under ${data.category}`,
                    createdAt: new Date(),
                },
            ],
        });

        this.notifier.notifyAllAdmins({
            type: "TICKET_CREATED",
            title: "New support ticket raised",
            message: `${reporterName} (${data.reporterRole}) raised #${ticket.ticketNumber}: ${ticket.subject}`,
            data: {
                ticketId: ticket.id,
                ticketNumber: ticket.ticketNumber,
                category: ticket.category,
                priority: ticket.priority,
            },
        });

        const admins = await this.userDirectory.listActiveAdmins();
        const audienceIds = Array.from(
            new Set([data.reporterId, ...admins.map((a) => a.id)])
        );

        this.eventBus?.publish<TicketSyncEvent>(EVENT_TYPES.TICKET_SYNC, {
            userIds: audienceIds,
            action: "CREATED",
            ticketId: ticket.id!,
            status: ticket.status,
        });

        return TicketMapper.toDTO(ticket, users, { includeInternalNotes: false });
    }
}
