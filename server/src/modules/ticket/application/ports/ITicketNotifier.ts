import { UserRole } from "../../../auth/domain/enum/UserRole";

export interface NotifyTicketUserParams {
    userId: string;
    recipientRole: UserRole;
    type: string;
    title: string;
    message: string;
    data?: Record<string, unknown>;
}

export interface ITicketNotifier {
    notifyUser(params: NotifyTicketUserParams): Promise<void>;
    notifyAllAdmins(params: Omit<NotifyTicketUserParams, "userId" | "recipientRole">): void;
}
