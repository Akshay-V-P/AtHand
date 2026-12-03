import type { ServiceRequestDraftDTO } from "../../application/dtos/ServiceRequestDraftDTO";
import type { Decision } from "../../infrastructure/graph/nodes/decideNextAction";
import type {
    TroubleshootingConversation,
    TroubleshootingConversationSummary,
    TroubleshootingDraftFormState,
    TroubleshootingPersistedMessage,
} from "../entities/TroubleshootingConversation";

export interface AppendTurnInput {
    userId: string;
    sessionId: string;
    customerMessage: TroubleshootingPersistedMessage;
    assistantMessage: TroubleshootingPersistedMessage;
    lastAction: Decision | null;
    isResolved: boolean;
    isEscalated: boolean;
    serviceRequestDraft?: ServiceRequestDraftDTO;
}

export interface UpdateDraftInput {
    sessionId: string;
    userId: string;
    serviceRequestDraft: ServiceRequestDraftDTO;
    draftFormState?: TroubleshootingDraftFormState | null;
}

export interface ITroubleshootingConversationRepository {
    findBySessionId(sessionId: string): Promise<TroubleshootingConversation | null>;
    findSummariesByUserId(
        userId: string
    ): Promise<TroubleshootingConversationSummary[]>;
    appendTurn(input: AppendTurnInput): Promise<TroubleshootingConversation>;
    updateDraft(
        input: UpdateDraftInput
    ): Promise<TroubleshootingConversation | null>;
    acquireSubmissionLock(
        sessionId: string,
        userId: string
    ): Promise<TroubleshootingConversation | null>;
    markSubmitted(input: {
        sessionId: string;
        userId: string;
        serviceRequestId: string;
        serviceRequestDraft: ServiceRequestDraftDTO;
        draftFormState: TroubleshootingDraftFormState | null;
    }): Promise<TroubleshootingConversation | null>;
    releaseSubmissionLock(sessionId: string, userId: string): Promise<void>;
}
