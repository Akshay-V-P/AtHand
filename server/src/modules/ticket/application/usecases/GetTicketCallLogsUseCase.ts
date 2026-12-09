import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { ITicketCallLogRepository } from "../../domain/repositories/ITicketCallLogRepository";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";
import { TicketCallLogDTO } from "../dtos/TicketDTOs";
import { TicketMapper } from "../mappers/TicketMapper";
import { ITicketUserDirectory } from "../ports/ITicketUserDirectory";

export interface GetTicketCallLogsInput {
    ticketId: string;
    requesterId: string;
    isAdmin: boolean;
}

export class GetTicketCallLogsUseCase
    implements IUsecase<GetTicketCallLogsInput, TicketCallLogDTO[]>
{
    constructor(
        private readonly ticketRepository: ITicketRepository,
        private readonly callLogRepository: ITicketCallLogRepository,
        private readonly userDirectory: ITicketUserDirectory
    ) {}

    async execute(data: GetTicketCallLogsInput): Promise<TicketCallLogDTO[]> {
        const ticket = await this.ticketRepository.findById(data.ticketId);
        if (!ticket) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        const isReporter = ticket.reporterId === data.requesterId;
        const isCounterparty =
            ticket.includeCounterpartyInChat &&
            ticket.counterpartyUserId === data.requesterId;

        if (!data.isAdmin && !isReporter && !isCounterparty) {
            throw new AppError(
                "Unauthorized to view call logs for this ticket",
                HttpStatus.FORBIDDEN
            );
        }

        const allLogs = await this.callLogRepository.findByTicketId(data.ticketId);
        const visibleLogs = data.isAdmin
            ? allLogs
            : allLogs.filter(
                  (log) =>
                      log.actorId === data.requesterId ||
                      log.targetUserId === data.requesterId
              );

        const userIds = visibleLogs.flatMap((log) =>
            [log.actorId, log.targetUserId].filter((id): id is string =>
                Boolean(id)
            )
        );
        const users = await this.userDirectory.getUserSummaries(userIds);

        return visibleLogs.map((log) =>
            TicketMapper.toCallLogDTO(log, users, {
                includePhoneNumber:
                    data.isAdmin || log.actorId === data.requesterId,
            })
        );
    }
}
