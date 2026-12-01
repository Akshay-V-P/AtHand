import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { TicketCategory } from "../../domain/enums/TicketCategory";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import {
    ITicketReferenceResolver,
    LinkableResourceItem,
} from "../../domain/services/ITicketReferenceResolver";

export interface GetLinkableResourcesInput {
    category: TicketCategory;
    reporterId: string;
    reporterRole: TicketReporterRole;
}

export class GetLinkableResourcesUseCase
    implements IUsecase<GetLinkableResourcesInput, LinkableResourceItem[]>
{
    constructor(private readonly referenceResolver: ITicketReferenceResolver) {}

    async execute(
        data: GetLinkableResourcesInput
    ): Promise<LinkableResourceItem[]> {
        return this.referenceResolver.listLinkableResources(data);
    }
}
