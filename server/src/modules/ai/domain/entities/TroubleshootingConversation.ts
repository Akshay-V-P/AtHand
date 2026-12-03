import type { ServiceRequestDraftDTO } from "../../application/dtos/ServiceRequestDraftDTO";
import type { Decision } from "../../infrastructure/graph/nodes/decideNextAction";

export type TroubleshootingMessageRole = "customer" | "assistant";

export type TroubleshootingSubmissionStatus =
    | "NONE"
    | "DRAFT"
    | "SUBMITTING"
    | "SUBMITTED";

export interface TroubleshootingPersistedMessage {
    role: TroubleshootingMessageRole;
    content: string;
    nextAction?: Decision;
    isResolved?: boolean;
    timestamp: Date;
}

export interface TroubleshootingDraftAddress {
    houseName: string;
    area: string;
    city: string;
    state: string;
    pincode: string;
    coordinates: {
        type: "Point";
        coordinates: [number, number];
    };
}

export interface TroubleshootingDraftFormState {
    selectedAddressId?: string;
    address?: TroubleshootingDraftAddress;
    urgency?: "LOW" | "NORMAL" | "HIGH" | "EMERGENCY";
    serviceMode?: "ONSITE" | "WORKSHOP" | "COLLECTION_AND_RETURN";
    preferredDate?: string;
    preferredTimeSlot?: string;
    media?: string[];
}

export interface TroubleshootingConversation {
    id?: string;
    userId: string;
    sessionId: string;
    title: string;
    messages: TroubleshootingPersistedMessage[];
    lastAction: Decision | null;
    isResolved: boolean;
    isEscalated: boolean;
    serviceRequestDraft: ServiceRequestDraftDTO | null;
    draftFormState: TroubleshootingDraftFormState | null;
    submissionStatus: TroubleshootingSubmissionStatus;
    serviceRequestId: string | null;
    submittedAt: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface TroubleshootingConversationSummary {
    sessionId: string;
    title: string;
    lastAction: Decision | null;
    isResolved: boolean;
    isEscalated: boolean;
    submissionStatus: TroubleshootingSubmissionStatus;
    serviceRequestId: string | null;
    messageCount: number;
    lastMessagePreview: string;
    createdAt: Date;
    updatedAt: Date;
}
