import { useParams } from "react-router-dom";
import { TicketDetailWorkspace } from "@/features/tickets";

export default function AdminTicketDetailPage() {
    const { id } = useParams<{ id: string }>();
    if (!id) return null;

    return (
        <div className="p-6 sm:p-8 max-w-7xl mx-auto">
            <TicketDetailWorkspace
                ticketId={id}
                mode="ADMIN"
                backPath="/admin/resolution-center"
            />
        </div>
    );
}
