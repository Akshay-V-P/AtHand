// components/Sidebar.jsx
import { logout } from '@/features/auth/store/authSlice';
import { LayoutDashboard, Inbox, Wrench, Briefcase, Star, DollarSign, User, LifeBuoy, HelpCircle, LogOut } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { NavLink } from 'react-router-dom';
import { clearProvider } from '../../store/providerSlice';
import { clearProviderApplication } from '../../applyAsProvider/store/providerApplicationSlice';
import { accountServices } from '@/features/customer/account/services/accountServices';
import toast from 'react-hot-toast';
import { Modal } from '@/shared/components/Modal';
import { useState } from 'react';
import SidebarItem from '../../applyAsProvider/components/SideBarItem';

export default function Sidebar() {
  const menuItems = [
    { name: 'Dashboard', icon: LayoutDashboard, to: '/provider/dashboard' },
    { name: 'Request Inbox', icon: Inbox, to: '/provider/dashboard/requests' },
    { name: 'Active Repairs', icon: Wrench, to: '/provider/dashboard/repairs' },
    { name: 'My Services', icon: Briefcase, to: '/provider/dashboard/services' },
    { name: 'Reviews', icon: Star, to: '/provider/dashboard/reviews' },
    { name: 'Wallet & Earnings', icon: DollarSign, to: '/provider/dashboard/wallet' },
    { name: 'Support & Tickets', icon: LifeBuoy, to: '/provider/dashboard/tickets' },
    { name: 'Account', icon: User, to: '/provider/dashboard/account' },

  ];

  const dispatch = useDispatch()
  
    const [isModalOpen, setIsModalOpen] = useState  (false);

  const logoutHandler = async () => {
    try {
      await accountServices.logout({ context: "USER" });
      dispatch(logout());
      dispatch(clearProvider());
      dispatch(clearProviderApplication());
    } catch (error: any) {
      console.log(error);
      toast.error(error.response?.message || "Something went wrong");
    }
  };

  return (
    <aside className="w-64 bg-gray-50/50 border-r border-gray-200 flex flex-col h-[calc(100vh-4rem)]">
      <nav className="flex-1 py-6 space-y-1 overflow-y-auto">
        {menuItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.to}
            end={item.to === '/provider/dashboard'}
            className={({ isActive }) => `flex items-center px-6 py-3 text-sm font-medium transition-colors ${isActive
              ? 'text-indigo-600 bg-indigo-50 border-r-4 border-indigo-600'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
          >
            {({ isActive }) => (
              <>
                <item.icon className={`w-5 h-5 mr-3 ${isActive ? 'text-indigo-600' : 'text-gray-400'}`} />
                {item.name}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-gray-200 space-y-1">
        <a href="#" className="flex items-center px-2 py-2 text-sm font-medium text-gray-600 rounded-md hover:bg-gray-100">
          <div className="hidden md:block mt-auto pt-8 flex" onClick={() => setIsModalOpen(true)}>
          <LogOut className="w-4 h-4 shrink-0" />
            <p>Logout</p>
        </div>
        </a>
      </div>
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title='Logout'>
              <p className="text-gray-600 font-medium text-[1.05rem] leading-relaxed mb-8">
                Are you sure you want to logout?
              </p>
      
              <div className="flex flex-col sm:flex-row gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-medium text-sm border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logoutHandler();
                    setIsModalOpen(false);
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-medium text-sm bg-[#e30000] hover:bg-[#9f0000] text-white shadow-md transition-colors cursor-pointer"
                >
                  Logout
                </button>
              </div>
            </Modal>
    </aside>
  );
}