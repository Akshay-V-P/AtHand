import { useParams } from "react-router-dom";
import { TicketDetailWorkspace } from "@/features/tickets";

export default function CustomerTicketDetailPage() {
    const { id } = useParams<{ id: string }>();
    if (!id) return null;

    return (
        <TicketDetailWorkspace
            ticketId={id}
            mode="USER"
            backPath="/account/tickets"
        />
    );
}
