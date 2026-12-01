import ActiveServiceRequestsView from "../components/ActiveServiceRequestsView";

const ServiceRequestsListPage = () => {
    return (
        <ActiveServiceRequestsView
            variant="standalone"
            fromPath="/service-requests"
        />
    );
};

export default ServiceRequestsListPage;
