import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { TicketSyncEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { ChatParticipantRole } from "../../../chat/domain/enums/ChatParticipantRole";
import { TicketCallOutcome } from "../../domain/enums/TicketCallOutcome";
import { TicketCallType } from "../../domain/enums/TicketCallType";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { TicketStatus } from "../../domain/enums/TicketStatus";
import { ITicketCallLogRepository } from "../../domain/repositories/ITicketCallLogRepository";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { RequestCallbackDTO, TicketCallLogDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketChatSyncService } from "../ports/ITicketChatSyncService";
import { ITicketNotifier } from "../ports/ITicketNotifier";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class RequestCallbackUseCase
    implements IUsecase<RequestCallbackDTO, TicketCallLogDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly callLogRepository: ITicketCallLogRepository,
        private readonly userDirectory: ITicketUserDirectory,
        private readonly chatSyncService: ITicketChatSyncService,
        private readonly notifier: ITicketNotifier,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(data: RequestCallbackDTO): Promise<TicketCallLogDTO> {
        const ticket = await this.ticketRepository.findById(data.ticketId);
        if (!ticket) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        const isReporter = ticket.reporterId === data.userId;
        const isCounterparty =
            ticket.includeCounterpartyInChat &&
            ticket.counterpartyUserId === data.userId;

        if (!isReporter && !isCounterparty) {
            throw new AppError(
                "Unauthorized to request a callback for this ticket",
                HttpStatus.FORBIDDEN
            );
        }

        if (ticket.status === TicketStatus.CLOSED) {
            throw new AppError(
                "Closed tickets no longer accept callback requests",
                HttpStatus.BAD_REQUEST
            );
        }

        const actorRole = isReporter
            ? ticket.reporterRole
            : ticket.reporterRole === TicketReporterRole.CUSTOMER
            ? "PROVIDER"
            : "CUSTOMER";

        const users = await this.userDirectory.getUserSummaries(
            [data.userId, ticket.assignedAdminId].filter((id): id is string =>
                Boolean(id)
            )
        );
        const actorSummary = users.get(data.userId);
        const actorName =
            actorRole === "PROVIDER"
                ? actorSummary?.businessName || actorSummary?.name || "Provider"
                : actorSummary?.name || "User";

        const log = await this.callLogRepository.create({
            ticketId: data.ticketId,
            actorId: data.userId,
            actorRole,
            targetUserId: ticket.assignedAdminId,
            targetRole: "ADMIN",
            phoneNumber: data.phoneNumber.trim(),
            callType: TicketCallType.CALLBACK_REQUEST,
            outcome: TicketCallOutcome.REQUESTED,
            preferredTime: data.preferredTime?.trim(),
            notes: data.notes?.trim(),
        });

        const preferredLabel = data.preferredTime?.trim()
            ? ` (Preferred time: ${data.preferredTime.trim()})`
            : "";

        await this.ticketRepository.updateById(
            data.ticketId,
            {},
            {
                type: "CALLBACK_REQUESTED",
                actorId: data.userId,
                actorRole,
                actorName,
                message: `${actorName} requested a phone callback${preferredLabel}`,
                createdAt: new Date(),
            }
        );

        const chatRole =
            actorRole === "PROVIDER"
                ? ChatParticipantRole.PROVIDER
                : ChatParticipantRole.CUSTOMER;

        await this.chatSyncService.appendSystemMessage({
            ticket,
            actorId: data.userId,
            actorRole: chatRole,
            content: `${actorName} requested a phone callback${preferredLabel}.`,
        });

        if (ticket.assignedAdminId) {
            await this.notifier.notifyUser({
                userId: ticket.assignedAdminId,
                recipientRole: UserRole.ADMIN,
                type: "TICKET_CALLBACK",
                title: `Callback requested on #${ticket.ticketNumber}`,
                message: `${actorName} requested a call on ${data.phoneNumber.trim()}${preferredLabel}.`,
                data: { ticketId: ticket.id, ticketNumber: ticket.ticketNumber },
            });
        } else {
            this.notifier.notifyAllAdmins({
                type: "TICKET_CALLBACK",
                title: `Callback requested on #${ticket.ticketNumber}`,
                message: `${actorName} requested a call on ${data.phoneNumber.trim()}${preferredLabel}.`,
                data: { ticketId: ticket.id, ticketNumber: ticket.ticketNumber },
            });
        }

        const admins = await this.userDirectory.listActiveAdmins();
        this.eventBus?.publish<TicketSyncEvent>(EVENT_TYPES.TICKET_SYNC, {
            userIds: Array.from(
                new Set([ticket.reporterId, ...admins.map((a) => a.id)])
            ),
            action: "UPDATED",
            ticketId: ticket.id!,
            status: ticket.status,
        });

        return TicketMapper.toCallLogDTO(log, users);
    }
}
