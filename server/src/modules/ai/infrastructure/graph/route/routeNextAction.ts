import { TroubleshootingStateType } from "../state/TroubleshootingState";



export const routeNextAction = (state: TroubleshootingStateType) => {
    switch (state.nextAction) {
        case "ASK_QUESTION":
            return "askQuestion";

        case "SUGGEST_CHECK":
            return "suggestCheck";

        case "RESOLVED":
            return "handleResolved";

        case "ESCALATE":
            return "escalate";

        default:
            throw new Error(
                `Invalid troubleshooting action: ${state.nextAction}`
            );
    }
};
