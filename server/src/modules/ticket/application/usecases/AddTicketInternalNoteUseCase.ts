import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { AddTicketInternalNoteDTO, TicketResponseDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class AddTicketInternalNoteUseCase
    implements IUsecase<AddTicketInternalNoteDTO, TicketResponseDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly userDirectory: ITicketUserDirectory
    ) {}

    async execute(data: AddTicketInternalNoteDTO): Promise<TicketResponseDTO> {
        const content = data.content.trim();
        if (!content) {
            throw new AppError("Note content is required", HttpStatus.BAD_REQUEST);
        }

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
        const authorName = users.get(data.adminId)?.name || "Admin";

        const updated = await this.ticketRepository.updateById(
            data.ticketId,
            {},
            undefined,
            {
                authorId: data.adminId,
                authorName,
                content,
                createdAt: new Date(),
            }
        );

        if (!updated) {
            throw new AppError(
                "Failed to save internal note",
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }

        return TicketMapper.toDTO(updated, users, { includeInternalNotes: true });
    }
}
