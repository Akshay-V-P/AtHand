import type { ServiceRequestDraftDTO } from "./ServiceRequestDraftDTO";
import type {
    TroubleshootingDraftAddress,
    TroubleshootingDraftFormState,
} from "../../domain/entities/TroubleshootingConversation";

export interface ProcessTroubleshootingTurnDTO {
    userId: string;
    sessionId: string;
    message: string;
}

export interface UpdateTroubleshootingDraftDTO {
    userId: string;
    sessionId: string;
    draft: Partial<ServiceRequestDraftDTO>;
    formState?: TroubleshootingDraftFormState | null;
}

export interface SubmitTroubleshootingServiceRequestDTO {
    userId: string;
    sessionId: string;
    title: string;
    description: string;
    categoryId: string;
    productBrand?: string;
    productModel?: string;
    address: TroubleshootingDraftAddress;
    urgency: "LOW" | "NORMAL" | "HIGH" | "EMERGENCY";
    serviceMode: "ONSITE" | "WORKSHOP" | "COLLECTION_AND_RETURN";
    preferredDate?: string;
    preferredTimeSlot?: string;
    media?: string[];
    selectedAddressId?: string;
}
