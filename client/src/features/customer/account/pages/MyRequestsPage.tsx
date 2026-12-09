import ActiveServiceRequestsView from "@/features/service-requests/components/ActiveServiceRequestsView";

export default function MyRequestsPage() {
    return (
        <ActiveServiceRequestsView
            variant="account"
            fromPath="/account/my-requests"
        />
    );
}
