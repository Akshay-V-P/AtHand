import { ILocationDetails } from "../../domain/entities/ProviderDraft";
import { ProviderAvailability } from "../../domain/entities/Provider";
import { ProviderStatus } from "../../domain/enums/ProviderStatus";

export interface IProviderUpdateData {
    businessName?: string,
    contactPerson?: string,
    phone?: string,
    email?: string,
    serviceCategory?: string,
    location?: ILocationDetails,
    serviceRadius?: number,
    status?: ProviderStatus,
    experience?: number,
    averageRating?: number,
    totalReview?: number,
    completedJobs?: number,
    about?: string,
    availability?: ProviderAvailability,
    avgResponseTime?: string,
    offersOnsite?: boolean,
    travelFee?: number,
    defaultDiagnosticFee?: number,
}

export interface UpdateProviderDto {
    id: string;
    updateData: IProviderUpdateData;
    actorUserId?: string;
}