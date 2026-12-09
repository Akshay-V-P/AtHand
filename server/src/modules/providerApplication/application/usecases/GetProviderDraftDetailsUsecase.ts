import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { ProviderDraft } from "../../../provider/domain/entities/ProviderDraft";
import { IProviderDraftRepository } from "../../../provider/domain/repositories/IProviderDraftRepository";
import { CreateProviderDto } from "../dtos/CreateProviderDto";

export class GetProvierDraftDetailsUsecase implements IUsecase<CreateProviderDto, ProviderDraft>{
    constructor(
        private readonly providerDraftRepo:IProviderDraftRepository,
    ) { }
    
    async execute(data: CreateProviderDto): Promise<ProviderDraft> {

        const providerDraft = await this.providerDraftRepo.findByUserId(data.userId)

        
        if (!providerDraft) throw new NotFoundError("Provider draft not found")
        
        return providerDraft

    }
}