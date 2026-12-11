import { useRoutes } from 'react-router-dom';
import AuthRoutes from '@/features/auth/routes/authRoutes';
import customerRoute from '@/features/customer/routes/CustomerRoutes';
import ProviderRoutes from '@/features/provider/routes/ProviderRoutes';
import adminRoutes from '@/features/admin/routes/adminRoutes';
import NotFoundPage from '@/shared/pages/NotFoundPage';

const combinedRoutes = [
  ...AuthRoutes,
  ...customerRoute,
  ...ProviderRoutes,
  ...adminRoutes,
  {
    path: '*',
    element: <NotFoundPage />
  }
];

const AppRoutes = () => {
    return useRoutes(combinedRoutes);
};

export default AppRoutes;
