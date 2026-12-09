import { TicketListView } from "@/features/tickets";

export default function ProviderTicketsPage() {
    return (
        <div className="p-6 max-w-6xl mx-auto">
            <TicketListView
                reporterRole="PROVIDER"
                detailBasePath="/provider/dashboard/tickets"
                title="Provider Support & Disputes"
                subtitle="Raise tickets for order disputes, payouts, wallet transactions, account, or general support."
            />
        </div>
    );
}
