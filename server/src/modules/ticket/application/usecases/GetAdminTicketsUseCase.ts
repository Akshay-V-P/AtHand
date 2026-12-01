import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import {
    AdminTicketsResultDTO,
    GetAdminTicketsDTO,
} from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export class GetAdminTicketsUseCase
    implements IUsecase<GetAdminTicketsDTO, AdminTicketsResultDTO>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly userDirectory: ITicketUserDirectory
    ) {}

    async execute(data: GetAdminTicketsDTO): Promise<AdminTicketsResultDTO> {
        const result = await this.ticketRepository.findAllForAdmin({
            status: data.status,
            category: data.category,
            priority: data.priority,
            assignedAdminId: data.assignedAdminId,
            unassignedOnly: data.unassignedOnly,
            search: data.search,
            page: data.page,
            limit: data.limit,
        });

        const userIds = result.items.flatMap((t) =>
            [t.reporterId, t.counterpartyUserId, t.assignedAdminId].filter(
                (id): id is string => Boolean(id)
            )
        );
        const users = await this.userDirectory.getUserSummaries(userIds);

        return {
            items: result.items.map((ticket) =>
                TicketMapper.toDTO(ticket, users, { includeInternalNotes: true })
            ),
            totalItems: result.totalItems,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
            stats: result.stats,
        };
    }
}
