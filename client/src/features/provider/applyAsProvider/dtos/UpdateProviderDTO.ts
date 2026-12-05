import type { ProviderStatus } from "@/shared/enums/ProviderStatus";
import type { ILocationDetails } from "@/shared/types/ILocationDetails";

export interface IProviderAvailability {
    days: string[];
    startTime: string;
    endTime: string;
}

export interface IProviderUpdateData {
    businessName?: string;
    contactPerson?: string;
    phone?: string;
    email?: string;
    serviceCategory?: string;
    location?: ILocationDetails;
    serviceRadius?: number;
    status?: ProviderStatus;
    experience?: number;
    averageRating?: number;
    totalReview?: number;
    completedJobs?: number;
    about?: string;
    availability?: IProviderAvailability;
    avgResponseTime?: string;
    offersOnsite?: boolean;
    travelFee?: number;
    defaultDiagnosticFee?: number;
}

export interface UpdateProviderDto {
    id: string;
    updateData: IProviderUpdateData;
}
