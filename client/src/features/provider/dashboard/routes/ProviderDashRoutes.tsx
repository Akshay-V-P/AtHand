import type { RouteObject } from "react-router-dom";
import Dashboard from "../pages/Dashboard";
import ProviderDashLayout from "../layouts/ProviderDashLayout";
import MyServices from "../pages/MyServices";
import AddNewService from "../pages/AddNewService";
import EditService from "../pages/EditService";
import RequestInbox from "../pages/RequestInbox";
import RequestReviewQuote from "../pages/RequestReviewQuote";
import ActiveRepairs from "../pages/ActiveRepairs";
import ManageRepairOrder from "../pages/ManageRepairOrder";
import ProviderWalletPage from "../pages/ProviderWalletPage";
import ProviderAccountPage from "../pages/ProviderAccountPage";
import ProviderReviewsPage from "../pages/ProviderReviewsPage";
import ProviderTicketsPage from "../pages/ProviderTicketsPage";
import ProviderTicketDetailPage from "../pages/ProviderTicketDetailPage";

export const ProviderDashRoutes: RouteObject[] = [
    {
        element: <ProviderDashLayout />,
        children: [
            {
                path: "/provider/dashboard",
                element: <Dashboard />
            },
            {
                path: "/provider/dashboard/repairs",
                element: <ActiveRepairs />
            },
            {
                path: "/provider/dashboard/repairs/:id",
                element: <ManageRepairOrder />
            },
            {
                path: "/provider/dashboard/services",
                element: <MyServices />
            },
            {
                path: "/provider/dashboard/requests",
                element: <RequestInbox />
            },
            {
                path: "/provider/dashboard/requests/:id",
                element: <RequestReviewQuote />
            },
            {
                path: "/provider/dashboard/services/new",
                element: <AddNewService />
            },
            {
                path: "/provider/dashboard/services/edit/:id",
                element: <EditService />
            },
            {
                path: "/provider/dashboard/wallet",
                element: <ProviderWalletPage />
            },
            {
                path: "/provider/dashboard/earnings",
                element: <ProviderWalletPage />
            },
            {
                path: "/provider/dashboard/account",
                element: <ProviderAccountPage />
            },
            {
                path: "/provider/dashboard/reviews",
                element: <ProviderReviewsPage />
            },
            {
                path: "/provider/dashboard/tickets",
                element: <ProviderTicketsPage />
            },
            {
                path: "/provider/dashboard/tickets/:id",
                element: <ProviderTicketDetailPage />
            }
        ]
    }
]
