import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { TicketSyncEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { ChatParticipantRole } from "../../../chat/domain/enums/ChatParticipantRole";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { ITicketCallLogRepository } from "../../domain/repositories/ITicketCallLogRepository";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { LogPhoneCallDTO, TicketCallLogDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketChatSyncService } from "../ports/ITicketChatSyncService";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class LogPhoneCallUseCase
    implements IUsecase<LogPhoneCallDTO, TicketCallLogDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly callLogRepository: ITicketCallLogRepository,
        private readonly userDirectory: ITicketUserDirectory,
        private readonly chatSyncService: ITicketChatSyncService,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(data: LogPhoneCallDTO): Promise<TicketCallLogDTO> {
        const ticket = await this.ticketRepository.findById(data.ticketId);
        if (!ticket) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        const targetUserId =
            data.targetRole ===
            (ticket.reporterRole === TicketReporterRole.CUSTOMER
                ? "CUSTOMER"
                : "PROVIDER")
                ? ticket.reporterId
                : ticket.counterpartyUserId;

        const users = await this.userDirectory.getUserSummaries(
            [data.adminId, targetUserId].filter((id): id is string => Boolean(id))
        );
        const adminName = users.get(data.adminId)?.name || "Admin Support";
        const targetSummary = targetUserId ? users.get(targetUserId) : undefined;
        const targetName = targetSummary
            ? data.targetRole === "PROVIDER"
                ? targetSummary.businessName || targetSummary.name
                : targetSummary.name
            : data.targetRole;

        const log = await this.callLogRepository.create({
            ticketId: data.ticketId,
            actorId: data.adminId,
            actorRole: "ADMIN",
            targetUserId,
            targetRole: data.targetRole,
            phoneNumber: data.phoneNumber.trim(),
            callType: data.callType,
            outcome: data.outcome,
            durationSeconds: data.durationSeconds,
            notes: data.notes?.trim(),
        });

        const summaryMsg = `${adminName} logged a ${data.callType.replace(/_/g, " ").toLowerCase()} with ${targetName} — ${data.outcome.replace(/_/g, " ")}`;

        await this.ticketRepository.updateById(
            data.ticketId,
            {},
            {
                type: "CALL_LOGGED",
                actorId: data.adminId,
                actorRole: "ADMIN",
                actorName: adminName,
                message: summaryMsg,
                createdAt: new Date(),
            }
        );

        await this.chatSyncService.appendSystemMessage({
            ticket,
            actorId: data.adminId,
            actorRole: ChatParticipantRole.ADMIN,
            content: `${summaryMsg}${data.notes?.trim() ? `: "${data.notes.trim()}"` : ""}`,
        });

        const admins = await this.userDirectory.listActiveAdmins();
        this.eventBus?.publish<TicketSyncEvent>(EVENT_TYPES.TICKET_SYNC, {
            userIds: Array.from(
                new Set([
                    ticket.reporterId,
                    ...(ticket.counterpartyUserId && ticket.includeCounterpartyInChat
                        ? [ticket.counterpartyUserId]
                        : []),
                    ...admins.map((a) => a.id),
                ])
            ),
            action: "UPDATED",
            ticketId: ticket.id!,
            status: ticket.status,
        });

        return TicketMapper.toCallLogDTO(log, users);
    }
}
