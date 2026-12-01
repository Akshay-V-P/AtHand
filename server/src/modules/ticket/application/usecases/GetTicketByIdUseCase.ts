import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { TicketResponseDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export interface GetTicketByIdInput {
    ticketId: string;
    requesterId: string;
    isAdmin: boolean;
}

export class GetTicketByIdUseCase
    implements IUsecase<GetTicketByIdInput, TicketResponseDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly userDirectory: ITicketUserDirectory
    ) {}

    async execute(data: GetTicketByIdInput): Promise<TicketResponseDTO> {
        const ticket = await this.ticketRepository.findById(data.ticketId);
        if (!ticket) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        const isReporter = ticket.reporterId === data.requesterId;
        const isInvitedCounterparty =
            ticket.includeCounterpartyInChat &&
            ticket.counterpartyUserId === data.requesterId;

        if (!data.isAdmin && !isReporter && !isInvitedCounterparty) {
            throw new AppError(
                "Unauthorized to view this ticket",
                HttpStatus.FORBIDDEN
            );
        }

        const userIds = [
            ticket.reporterId,
            ticket.counterpartyUserId,
            ticket.assignedAdminId,
            ...(ticket.activities ?? []).map((a) => a.actorId),
            ...(data.isAdmin ? (ticket.internalNotes ?? []).map((n) => n.authorId) : []),
        ].filter((id): id is string => Boolean(id));

        const users = await this.userDirectory.getUserSummaries(userIds);

        return TicketMapper.toDTO(ticket, users, {
            includeInternalNotes: data.isAdmin,
        });
    }
}
