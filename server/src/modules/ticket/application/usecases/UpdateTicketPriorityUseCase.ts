import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { TicketSyncEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { TicketResponseDTO, UpdateTicketPriorityDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class UpdateTicketPriorityUseCase
    implements IUsecase<UpdateTicketPriorityDTO, TicketResponseDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly userDirectory: ITicketUserDirectory,
        private readonly eventBus?: IEventBus
    ) {}

    async execute(data: UpdateTicketPriorityDTO): Promise<TicketResponseDTO> {
        const ticket = await this.ticketRepository.findById(data.ticketId);
        if (!ticket) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        const users = await this.userDirectory.getUserSummaries(
            [
                ticket.reporterId,
                data.adminId,
                ticket.assignedAdminId,
                ticket.counterpartyUserId,
            ].filter((id): id is string => Boolean(id))
        );
        const actorName = users.get(data.adminId)?.name || "Admin";

        const updated = await this.ticketRepository.updateById(
            data.ticketId,
            { priority: data.priority },
            {
                type: "PRIORITY_CHANGED",
                actorId: data.adminId,
                actorRole: "ADMIN",
                actorName,
                message: `Priority changed from ${ticket.priority} to ${data.priority}`,
                metadata: { from: ticket.priority, to: data.priority },
                createdAt: new Date(),
            }
        );

        if (!updated) {
            throw new AppError(
                "Failed to update ticket priority",
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }

        const admins = await this.userDirectory.listActiveAdmins();
        this.eventBus?.publish<TicketSyncEvent>(EVENT_TYPES.TICKET_SYNC, {
            userIds: Array.from(new Set([updated.reporterId, ...admins.map((a) => a.id)])),
            action: "UPDATED",
            ticketId: updated.id!,
            status: updated.status,
        });

        return TicketMapper.toDTO(updated, users, { includeInternalNotes: true });
    }
}
