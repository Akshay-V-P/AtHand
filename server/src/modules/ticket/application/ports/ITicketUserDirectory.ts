export interface TicketUserSummary {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    providerPhone?: string;
    avatarUrl: string | null;
    businessName?: string;
}

export interface ITicketUserDirectory {
    getUserSummaries(userIds: string[]): Promise<Map<string, TicketUserSummary>>;
    listActiveAdmins(): Promise<TicketUserSummary[]>;
    isActiveAdmin(userId: string): Promise<boolean>;
}
