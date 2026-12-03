import { ServiceRequestUrgency } from "../../domain/enums/ServiceRequestUrgency";
import { ServiceRequestStatus } from "../../domain/enums/ServiceRequestStatus";

export interface CreateServiceRequestDTO {
    userId: string;
    categoryId: string;
    providerId?: string;
    providerServiceId?: string;
    address: {
        houseName: string;
        area: string;
        city: string;
        state: string;
        pincode: string;
        coordinates: {
            type: "Point";
            coordinates: [number, number];
        };
    };
    title: string;
    description: string;
    urgency?: ServiceRequestUrgency;
    onSite?: boolean;
    serviceMode?: string;
    media?: string[];
    productBrand?: string;
    productModel?: string;
    preferredDate?: Date;
    preferredTimeSlot?: string;
    source?: "MANUAL" | "AI";
    troubleshooting?: {
        sessionId?: string | null;
        diagnosis?: string | null;
        attemptedSteps?: string[];
        outcome?: "RESOLVED" | "UNRESOLVED" | "ESCALATED";
    };
}

export interface UpdateServiceRequestDTO {
    id: string;
    title?: string;
    description?: string;
    urgency?: ServiceRequestUrgency;
    media?: string[];
    preferredDate?: Date;
    preferredTimeSlot?: string;
    source?: "MANUAL" | "AI";
    troubleshooting?: {
        sessionId?: string | null;
        diagnosis?: string | null;
        attemptedSteps?: string[];
        outcome?: "RESOLVED" | "UNRESOLVED" | "ESCALATED";
    };
}

export interface GetServiceRequestsDTO {
    userId: string;
    page: number;
    limit: number;
    status?: ServiceRequestStatus;
    statuses?: ServiceRequestStatus[];
}
