import { type RouteObject } from "react-router-dom";
import Profile from "../pages/Profile";
import AccountLayout from "../layouts/AccountLayout";
import ProtectedRoute from "@/features/auth/components/ProtectedRoute";
import AddressPage from "../pages/AddressPage";
import CustomerWalletPage from "../pages/CustomerWalletPage";
import FavoritesPage from "../pages/FavoritesPage";
import MyRequestsPage from "../pages/MyRequestsPage";
import ServiceHistoryPage from "../pages/ServiceHistoryPage";
import CustomerTicketsPage from "../pages/CustomerTicketsPage";
import CustomerTicketDetailPage from "../pages/CustomerTicketDetailPage";

const accountRoutes: RouteObject[] = [
    {
        element: <ProtectedRoute />,
        children: [
            {
                path: "/account",
                element: <AccountLayout />,
                children: [
                    {
                        index: true,
                        path: '/account/profile',
                        element: <Profile />
                    },
                    {
                        path: '/account/address',
                        element: <AddressPage />
                    },
                    {
                        path: '/account/wallet',
                        element: <CustomerWalletPage />
                    },
                    {
                        path: '/account/favorites',
                        element: <FavoritesPage />
                    },
                    {
                        path: '/account/my-requests',
                        element: <MyRequestsPage />
                    },
                    {
                        path: '/account/service-history',
                        element: <ServiceHistoryPage />
                    },
                    {
                        path: '/account/tickets',
                        element: <CustomerTicketsPage />
                    },
                    {
                        path: '/account/tickets/:id',
                        element: <CustomerTicketDetailPage />
                    }
                ]
            }
        ]
    }
]

export default accountRoutes;
