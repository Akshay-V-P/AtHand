import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { TicketSyncEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { ChatParticipantRole } from "../../../chat/domain/enums/ChatParticipantRole";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import {
    TicketResponseDTO,
    ToggleCounterpartyMediationDTO,
} from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketChatSyncService } from "../ports/ITicketChatSyncService";
import { ITicketNotifier } from "../ports/ITicketNotifier";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class ToggleCounterpartyMediationUseCase
    implements IUsecase<ToggleCounterpartyMediationDTO, TicketResponseDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly userDirectory: ITicketUserDirectory,
        private readonly chatSyncService: ITicketChatSyncService,
        private readonly notifier: ITicketNotifier,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(
        data: ToggleCounterpartyMediationDTO
    ): Promise<TicketResponseDTO> {
        const ticket = await this.ticketRepository.findById(data.ticketId);
        if (!ticket) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        if (!ticket.counterpartyUserId) {
            throw new AppError(
                "This ticket has no linked counterparty to invite",
                HttpStatus.BAD_REQUEST
            );
        }

        const users = await this.userDirectory.getUserSummaries([
            ticket.reporterId,
            ticket.counterpartyUserId,
            data.adminId,
            ...(ticket.assignedAdminId ? [ticket.assignedAdminId] : []),
        ]);
        const adminName = users.get(data.adminId)?.name || "Admin";
        const counterpartyRole =
            ticket.reporterRole === TicketReporterRole.CUSTOMER
                ? TicketReporterRole.PROVIDER
                : TicketReporterRole.CUSTOMER;
        const counterpartySummary = users.get(ticket.counterpartyUserId);
        const counterpartyName =
            counterpartyRole === TicketReporterRole.PROVIDER
                ? counterpartySummary?.businessName ||
                  counterpartySummary?.name ||
                  "Provider"
                : counterpartySummary?.name || "Customer";

        const updated = await this.ticketRepository.updateById(
            data.ticketId,
            { includeCounterpartyInChat: data.includeCounterpartyInChat },
            {
                type: "MEDIATION_TOGGLED",
                actorId: data.adminId,
                actorRole: "ADMIN",
                actorName: adminName,
                message: data.includeCounterpartyInChat
                    ? `${adminName} added ${counterpartyName} to dispute mediation chat`
                    : `${adminName} restricted chat back to reporter and support`,
                createdAt: new Date(),
            }
        );

        if (!updated) {
            throw new AppError(
                "Failed to update mediation setting",
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }

        await this.chatSyncService.syncTicketConversation(updated);
        await this.chatSyncService.appendSystemMessage({
            ticket: updated,
            actorId: data.adminId,
            actorRole: ChatParticipantRole.ADMIN,
            content: data.includeCounterpartyInChat
                ? `${counterpartyName} has been added to this dispute chat for mediation.`
                : `Mediation chat has been restricted to the reporter and Admin Support.`,
        });

        if (data.includeCounterpartyInChat) {
            const counterpartyRole =
                updated.reporterRole === TicketReporterRole.CUSTOMER
                    ? UserRole.PROVIDER
                    : UserRole.USER;
            await this.notifier.notifyUser({
                userId: ticket.counterpartyUserId,
                recipientRole: counterpartyRole,
                type: "TICKET_MEDIATION",
                title: `Invited to dispute ticket #${updated.ticketNumber}`,
                message: `Admin support invited you to join dispute mediation for "${updated.subject}".`,
                data: {
                    ticketId: updated.id,
                    ticketNumber: updated.ticketNumber,
                },
            });
        }

        const admins = await this.userDirectory.listActiveAdmins();
        this.eventBus?.publish<TicketSyncEvent>(EVENT_TYPES.TICKET_SYNC, {
            userIds: Array.from(
                new Set([
                    updated.reporterId,
                    ticket.counterpartyUserId,
                    ...admins.map((a) => a.id),
                ])
            ),
            action: "UPDATED",
            ticketId: updated.id!,
            status: updated.status,
        });

        return TicketMapper.toDTO(updated, users, { includeInternalNotes: true });
    }
}
