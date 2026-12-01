import { useParams } from "react-router-dom";
import { TicketDetailWorkspace } from "@/features/tickets";

export default function ProviderTicketDetailPage() {
    const { id } = useParams<{ id: string }>();
    if (!id) return null;

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <TicketDetailWorkspace
                ticketId={id}
                mode="USER"
                backPath="/provider/dashboard/tickets"
            />
        </div>
    );
}
