export type TroubleshootingNextAction =
    | "ASK_QUESTION"
    | "SUGGEST_CHECK"
    | "RESOLVED"
    | "ESCALATE";

export type TroubleshootingUrgency =
    | "LOW"
    | "NORMAL"
    | "HIGH"
    | "EMERGENCY";

export type TroubleshootingServiceMode =
    | "ONSITE"
    | "WORKSHOP"
    | "COLLECTION_AND_RETURN";

export type TroubleshootingSubmissionStatus =
    | "NONE"
    | "DRAFT"
    | "SUBMITTING"
    | "SUBMITTED";

export interface ServiceRequestDraftDTO {
    title: string;
    description: string;
    categoryId: string | null;
    categoryName: string | null;
    productBrand: string;
    productModel: string;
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
    urgency?: TroubleshootingUrgency;
    serviceMode?: TroubleshootingServiceMode;
    preferredDate?: string;
    preferredTimeSlot?: string;
    media?: string[];
}

export interface SendTroubleshootingMessageRequest {
    message: string;
    sessionId: string;
}

export interface SendTroubleshootingMessageResponseData {
    sessionId: string;
    assistantResponse: string;
    nextAction: TroubleshootingNextAction;
    isResolved: boolean;
    serviceRequestDraft?: ServiceRequestDraftDTO;
}

export interface SendTroubleshootingMessageResponse {
    success: boolean;
    data: SendTroubleshootingMessageResponseData;
}

export type TroubleshootingMessageRole = "customer" | "assistant";

export interface TroubleshootingMessage {
    id: string;
    role: TroubleshootingMessageRole;
    content: string;
    nextAction?: TroubleshootingNextAction;
    isResolved?: boolean;
    createdAt: string;
    status?: "sent" | "failed";
}

export interface TroubleshootingConversationSummary {
    sessionId: string;
    title: string;
    lastAction: TroubleshootingNextAction | null;
    isResolved: boolean;
    isEscalated: boolean;
    submissionStatus: TroubleshootingSubmissionStatus;
    serviceRequestId: string | null;
    messageCount: number;
    lastMessagePreview: string;
    createdAt: string;
    updatedAt: string;
}

export interface TroubleshootingPersistedMessageDTO {
    role: TroubleshootingMessageRole;
    content: string;
    nextAction?: TroubleshootingNextAction;
    isResolved?: boolean;
    timestamp: string;
}

export interface TroubleshootingConversationDetail {
    id?: string;
    userId: string;
    sessionId: string;
    title: string;
    messages: TroubleshootingPersistedMessageDTO[];
    lastAction: TroubleshootingNextAction | null;
    isResolved: boolean;
    isEscalated: boolean;
    serviceRequestDraft: ServiceRequestDraftDTO | null;
    draftFormState: TroubleshootingDraftFormState | null;
    submissionStatus: TroubleshootingSubmissionStatus;
    serviceRequestId: string | null;
    submittedAt: string | null;
    createdAt?: string;
    updatedAt?: string;
}

export interface UpdateTroubleshootingDraftPayload {
    draft: Partial<ServiceRequestDraftDTO>;
    formState?: TroubleshootingDraftFormState | null;
}

export interface SubmitTroubleshootingServiceRequestPayload {
    title: string;
    description: string;
    categoryId: string;
    productBrand: string;
    productModel: string;
    address: TroubleshootingDraftAddress;
    urgency: TroubleshootingUrgency;
    serviceMode: TroubleshootingServiceMode;
    preferredDate?: string;
    preferredTimeSlot?: string;
    media?: string[];
    selectedAddressId?: string;
}

export interface SubmittedServiceRequestSummary {
    id: string;
    title: string;
    description: string;
    categoryId: string;
    status: string;
    urgency: TroubleshootingUrgency;
    serviceMode?: TroubleshootingServiceMode;
    productBrand?: string;
    productModel?: string;
    createdAt?: string;
}

export interface SubmitTroubleshootingServiceRequestResult {
    serviceRequest: SubmittedServiceRequestSummary;
    conversation: TroubleshootingConversationDetail;
}

export interface TroubleshootingErrorState {
    message: string;
    isAuthError: boolean;
    failedText: string;
}
