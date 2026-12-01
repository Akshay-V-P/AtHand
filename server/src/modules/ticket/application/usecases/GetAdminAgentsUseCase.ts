import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import {
    ITicketUserDirectory,
    TicketUserSummary,
} from "../ports/ITicketUserDirectory";

export class GetAdminAgentsUseCase implements IUsecase<void, TicketUserSummary[]> {
    constructor(private readonly userDirectory: ITicketUserDirectory) {}

    async execute(): Promise<TicketUserSummary[]> {
        return this.userDirectory.listActiveAdmins();
    }
}
