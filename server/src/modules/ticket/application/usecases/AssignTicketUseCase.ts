import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { TicketSyncEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { ChatParticipantRole } from "../../../chat/domain/enums/ChatParticipantRole";
import { TicketStatus } from "../../domain/enums/TicketStatus";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { AssignTicketDTO, TicketResponseDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketChatSyncService } from "../ports/ITicketChatSyncService";
import { ITicketNotifier } from "../ports/ITicketNotifier";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class AssignTicketUseCase
    implements IUsecase<AssignTicketDTO, TicketResponseDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly userDirectory: ITicketUserDirectory,
        private readonly chatSyncService: ITicketChatSyncService,
        private readonly notifier: ITicketNotifier,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(data: AssignTicketDTO): Promise<TicketResponseDTO> {
        const ticket = await this.ticketRepository.findById(data.ticketId);
        if (!ticket) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        if (ticket.status === TicketStatus.CLOSED) {
            throw new AppError(
                "Closed tickets cannot be reassigned",
                HttpStatus.BAD_REQUEST
            );
        }

        const isValidAdmin = await this.userDirectory.isActiveAdmin(
            data.assignedAdminId
        );
        if (!isValidAdmin) {
            throw new AppError(
                "Target user must be an active administrator",
                HttpStatus.BAD_REQUEST
            );
        }

        const users = await this.userDirectory.getUserSummaries([
            ticket.reporterId,
            data.assignedAdminId,
            data.assignedByAdminId,
            ...(ticket.counterpartyUserId ? [ticket.counterpartyUserId] : []),
        ]);
        const assigneeName = users.get(data.assignedAdminId)?.name || "Admin";
        const actorName = users.get(data.assignedByAdminId)?.name || "Admin";

        const nextStatus =
            ticket.status === TicketStatus.OPEN ? TicketStatus.WORKING : ticket.status;

        const updated = await this.ticketRepository.updateById(
            data.ticketId,
            {
                assignedAdminId: data.assignedAdminId,
                assignedByAdminId: data.assignedByAdminId,
                assignedAt: new Date(),
                status: nextStatus,
            },
            {
                type: "ASSIGNED",
                actorId: data.assignedByAdminId,
                actorRole: "ADMIN",
                actorName,
                message:
                    data.assignedAdminId === data.assignedByAdminId
                        ? `${actorName} claimed this ticket`
                        : `${actorName} assigned this ticket to ${assigneeName}`,
                metadata: { assignedAdminId: data.assignedAdminId },
                createdAt: new Date(),
            }
        );

        if (!updated) {
            throw new AppError(
                "Failed to assign ticket",
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }

        await this.chatSyncService.syncTicketConversation(updated);
        await this.chatSyncService.appendSystemMessage({
            ticket: updated,
            actorId: data.assignedByAdminId,
            actorRole: ChatParticipantRole.ADMIN,
            content: `${assigneeName} was assigned to handle ticket #${updated.ticketNumber}.`,
        });

        if (data.assignedAdminId !== data.assignedByAdminId) {
            await this.notifier.notifyUser({
                userId: data.assignedAdminId,
                recipientRole: UserRole.ADMIN,
                type: "TICKET_ASSIGNED",
                title: "Ticket assigned to you",
                message: `${actorName} assigned ticket #${updated.ticketNumber} (${updated.subject}) to you.`,
                data: { ticketId: updated.id, ticketNumber: updated.ticketNumber },
            });
        }

        const allAdmins = await this.userDirectory.listActiveAdmins();
        const audienceIds = Array.from(
            new Set([
                updated.reporterId,
                ...(updated.counterpartyUserId && updated.includeCounterpartyInChat
                    ? [updated.counterpartyUserId]
                    : []),
                ...allAdmins.map((a) => a.id),
            ])
        );

        this.eventBus?.publish<TicketSyncEvent>(EVENT_TYPES.TICKET_SYNC, {
            userIds: audienceIds,
            action: "UPDATED",
            ticketId: updated.id!,
            status: updated.status,
            assignedAdminId: updated.assignedAdminId,
        });

        return TicketMapper.toDTO(updated, users, { includeInternalNotes: true });
    }
}
