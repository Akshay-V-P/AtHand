import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { TicketSyncEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { ChatParticipantRole } from "../../../chat/domain/enums/ChatParticipantRole";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { TicketStatus } from "../../domain/enums/TicketStatus";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { TicketResponseDTO, UpdateTicketStatusDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketChatSyncService } from "../ports/ITicketChatSyncService";
import { ITicketNotifier } from "../ports/ITicketNotifier";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class UpdateTicketStatusUseCase
    implements IUsecase<UpdateTicketStatusDTO, TicketResponseDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly userDirectory: ITicketUserDirectory,
        private readonly chatSyncService: ITicketChatSyncService,
        private readonly notifier: ITicketNotifier,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(data: UpdateTicketStatusDTO): Promise<TicketResponseDTO> {
        const ticket = await this.ticketRepository.findById(data.ticketId);
        if (!ticket) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        if (!data.isAdmin) {
            if (ticket.reporterId !== data.actorId) {
                throw new AppError(
                    "Unauthorized to update this ticket status",
                    HttpStatus.FORBIDDEN
                );
            }

            const canConfirmClose =
                ticket.status === TicketStatus.RESOLVED &&
                data.status === TicketStatus.CLOSED;
            const canReopen =
                (ticket.status === TicketStatus.RESOLVED ||
                    ticket.status === TicketStatus.WAITING_ON_USER) &&
                data.status === TicketStatus.OPEN;

            if (!canConfirmClose && !canReopen) {
                throw new AppError(
                    "Reporters can only reopen resolved/waiting tickets or confirm closure",
                    HttpStatus.BAD_REQUEST
                );
            }
        }

        if (ticket.status === data.status) {
            const users = await this.userDirectory.getUserSummaries(
                [ticket.reporterId, ticket.assignedAdminId, ticket.counterpartyUserId].filter(
                    (id): id is string => Boolean(id)
                )
            );
            return TicketMapper.toDTO(ticket, users, {
                includeInternalNotes: data.isAdmin,
            });
        }

        const now = new Date();
        const updates: Record<string, unknown> = { status: data.status };

        if (data.status === TicketStatus.RESOLVED) {
            updates.resolvedAt = now;
            if (data.resolutionSummary?.trim()) {
                updates.resolutionSummary = data.resolutionSummary.trim();
            }
        } else if (data.status === TicketStatus.CLOSED) {
            updates.closedAt = now;
            if (data.resolutionSummary?.trim()) {
                updates.resolutionSummary = data.resolutionSummary.trim();
            }
        } else if (data.status === TicketStatus.OPEN || data.status === TicketStatus.WORKING) {
            updates.closedAt = undefined;
        }

        const users = await this.userDirectory.getUserSummaries(
            [
                ticket.reporterId,
                data.actorId,
                ticket.assignedAdminId,
                ticket.counterpartyUserId,
            ].filter((id): id is string => Boolean(id))
        );
        const actorName = users.get(data.actorId)?.name || (data.isAdmin ? "Admin" : "User");
        const actorRole = data.isAdmin ? "ADMIN" : ticket.reporterRole;

        const reasonSuffix = data.reason?.trim()
            ? ` (${data.reason.trim()})`
            : data.resolutionSummary?.trim()
            ? ` — ${data.resolutionSummary.trim()}`
            : "";

        const updated = await this.ticketRepository.updateById(
            data.ticketId,
            updates,
            {
                type: "STATUS_CHANGED",
                actorId: data.actorId,
                actorRole,
                actorName,
                message: `Status changed from ${ticket.status} to ${data.status}${reasonSuffix}`,
                metadata: { from: ticket.status, to: data.status },
                createdAt: now,
            }
        );

        if (!updated) {
            throw new AppError(
                "Failed to update ticket status",
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }

        await this.chatSyncService.syncTicketConversation(updated);

        const chatActorRole = data.isAdmin
            ? ChatParticipantRole.ADMIN
            : ticket.reporterRole === TicketReporterRole.PROVIDER
            ? ChatParticipantRole.PROVIDER
            : ChatParticipantRole.CUSTOMER;

        await this.chatSyncService.appendSystemMessage({
            ticket: updated,
            actorId: data.actorId,
            actorRole: chatActorRole,
            content:
                updated.status === TicketStatus.CLOSED
                    ? `Ticket #${updated.ticketNumber} closed. Chat is now read-only.`
                    : `Ticket #${updated.ticketNumber} status updated to ${updated.status.replace(/_/g, " ")}.`,
        });

        if (data.isAdmin) {
            await this.notifier.notifyUser({
                userId: updated.reporterId,
                recipientRole:
                    updated.reporterRole === TicketReporterRole.PROVIDER
                        ? UserRole.PROVIDER
                        : UserRole.USER,
                type: "TICKET_UPDATED",
                title: `Ticket #${updated.ticketNumber} updated`,
                message: `Your support ticket status is now ${updated.status.replace(/_/g, " ")}.`,
                data: {
                    ticketId: updated.id,
                    ticketNumber: updated.ticketNumber,
                    status: updated.status,
                },
            });
        } else if (updated.assignedAdminId) {
            await this.notifier.notifyUser({
                userId: updated.assignedAdminId,
                recipientRole: UserRole.ADMIN,
                type: "TICKET_UPDATED",
                title: `Ticket #${updated.ticketNumber} updated`,
                message: `${actorName} marked ticket #${updated.ticketNumber} as ${updated.status.replace(/_/g, " ")}.`,
                data: {
                    ticketId: updated.id,
                    ticketNumber: updated.ticketNumber,
                    status: updated.status,
                },
            });
        }

        const admins = await this.userDirectory.listActiveAdmins();
        const audienceIds = Array.from(
            new Set([
                updated.reporterId,
                ...(updated.counterpartyUserId && updated.includeCounterpartyInChat
                    ? [updated.counterpartyUserId]
                    : []),
                ...admins.map((a) => a.id),
            ])
        );

        this.eventBus?.publish<TicketSyncEvent>(EVENT_TYPES.TICKET_SYNC, {
            userIds: audienceIds,
            action: "UPDATED",
            ticketId: updated.id!,
            status: updated.status,
            assignedAdminId: updated.assignedAdminId,
        });

        return TicketMapper.toDTO(updated, users, {
            includeInternalNotes: data.isAdmin,
        });
    }
}
