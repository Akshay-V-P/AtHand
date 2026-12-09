import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { GetMyTicketsDTO, TicketResponseDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class GetMyTicketsUseCase
    implements IUsecase<GetMyTicketsDTO, PaginatedResult<TicketResponseDTO>>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly userDirectory: ITicketUserDirectory
    ) {}

    async execute(
        data: GetMyTicketsDTO
    ): Promise<PaginatedResult<TicketResponseDTO>> {
        const result = await this.ticketRepository.findAccessibleForUser(
            data.reporterId,
            {
                portalRole: data.portalRole,
                status: data.status,
                category: data.category,
                search: data.search,
                page: data.page,
                limit: data.limit,
            }
        );

        const userIds = result.items.flatMap((t) =>
            [t.reporterId, t.counterpartyUserId, t.assignedAdminId].filter(
                (id): id is string => Boolean(id)
            )
        );
        const users = await this.userDirectory.getUserSummaries(userIds);

        return {
            ...result,
            items: result.items.map((ticket) =>
                TicketMapper.toDTO(ticket, users, { includeInternalNotes: false })
            ),
        };
    }
}
