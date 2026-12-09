import { TicketListView } from "@/features/tickets";

export default function CustomerTicketsPage() {
    return (
        <TicketListView
            reporterRole="CUSTOMER"
            detailBasePath="/account/tickets"
        />
    );
}
