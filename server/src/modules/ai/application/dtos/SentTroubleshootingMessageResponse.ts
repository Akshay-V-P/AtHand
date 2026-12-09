import { Decision } from "../../infrastructure/graph/nodes/decideNextAction";
import { ServiceRequestDraftDTO } from "./ServiceRequestDraftDTO";

export interface SendTroubleshootingMessageResponse {
    sessionId: string;
    assistantResponse: string;
    nextAction: Decision | undefined;
    isResolved: boolean;
    serviceRequestDraft?: ServiceRequestDraftDTO;
}