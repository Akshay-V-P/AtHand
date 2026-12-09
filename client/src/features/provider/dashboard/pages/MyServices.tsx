import { useState } from 'react';
import { Plus, TrendingUp, Calendar, Filter, ChevronDown, Eye, ChevronLeft, ChevronRight, Edit, Wrench } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useAppSelector } from '../../../../hooks/storeHook';
import {
    providerServiceApi,
    type ServicePerformanceTag,
} from '../api/providerServiceApi';
import PresignedImage from '../../../../shared/components/PresignedImage';

const formatCurrency = (amount: number): string =>
    `₹${Number(amount || 0).toLocaleString('en-IN', {
        minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
    })}`;

const statusBadgeStyles = (tag: ServicePerformanceTag): { badge: string; bar: string } => {
    switch (tag) {
        case 'TOP PERFORMER':
            return { badge: 'bg-emerald-100 text-emerald-700', bar: 'bg-emerald-500' };
        case 'BLOCKED':
            return { badge: 'bg-rose-100 text-rose-700', bar: 'bg-rose-500' };
        case 'DRAFT':
            return { badge: 'bg-gray-100 text-gray-600', bar: 'bg-gray-400' };
        case 'ACTIVE':
        default:
            return { badge: 'bg-indigo-100 text-indigo-700', bar: 'bg-indigo-500' };
    }
};

export default function MyServices() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<'All Services' | 'Active' | 'Drafts'>('All Services');
    const tabs: Array<'All Services' | 'Active' | 'Drafts'> = ['All Services', 'Active', 'Drafts'];

    const providerId = useAppSelector((state) => state.provider.id);
    const [page, setPage] = useState(1);
    const limit = 10;

    const statusFilter =
        activeTab === 'Active' ? 'ACTIVE' : activeTab === 'Drafts' ? 'INACTIVE' : undefined;

    const servicesQuery = useQuery({
        queryKey: ['provider-services', providerId, page, statusFilter],
        queryFn: () =>
            providerServiceApi.getProviderServices({
                page,
                limit,
                providerId: providerId!,
                ...(statusFilter ? { status: statusFilter } : {}),
            }),
        enabled: Boolean(providerId),
        placeholderData: keepPreviousData,
    });

    const analyticsQuery = useQuery({
        queryKey: ['provider-catalog-analytics', providerId],
        queryFn: () => providerServiceApi.getCatalogAnalytics(providerId ?? undefined),
        enabled: Boolean(providerId),
    });

    const dashboardQuery = useQuery({
        queryKey: ['provider-dashboard-monthly-metrics', providerId],
        queryFn: () => providerServiceApi.getDashboard('month'),
        enabled: Boolean(providerId),
    });

    const services = servicesQuery.data?.data?.items || [];
    const totalPages = servicesQuery.data?.data?.totalPages || 1;
    const isLoading = servicesQuery.isLoading;

    const catalogAnalytics = analyticsQuery.data?.data;
    const analyticsRows = catalogAnalytics?.services || [];
    const dashboardData = dashboardQuery.data?.data;

    const activeServicesCount =
        catalogAnalytics?.activeServices ??
        services.filter((s) => s.status === 'ACTIVE').length;
    const totalServicesCount = catalogAnalytics?.totalServices ?? services.length;
    const totalBookingsCount = dashboardData?.kpis?.totalOrdersCount ?? 0;
    const completedBookingsCount = dashboardData?.kpis?.completedOrdersCount ?? 0;
    const activeBookingsCount = dashboardData?.kpis?.activeOrdersCount ?? 0;

    const latestMonthlyEarnings =
        dashboardData?.earningsSeries && dashboardData.earningsSeries.length > 0
            ? dashboardData.earningsSeries[dashboardData.earningsSeries.length - 1].earnings
            : dashboardData?.kpis?.periodEarnings ?? 0;

    return (
        <div className="max-w-7xl mx-auto p-8 bg-gray-50/30 min-h-screen">
            {/* Header section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">My Services</h1>
                    <p className="text-gray-500 text-sm">Manage your offerings, adjust availability, and track performance.</p>
                </div>
                <div className="mt-4 md:mt-0">
                    <Link to="/provider/dashboard/services/new" className="flex items-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 transition-colors shadow-sm">
                        <Plus className="w-4 h-4 mr-2" />
                        Create New Service
                    </Link>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                {/* Service Catalog */}
                <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex flex-col justify-between">
                    <div>
                        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Service Catalog</h3>
                        <div className="text-4xl font-bold text-indigo-600">
                            {analyticsQuery.isLoading ? '--' : activeServicesCount}
                        </div>
                    </div>
                    <div className="flex items-center text-xs font-medium text-emerald-600 mt-4">
                        <TrendingUp className="w-3 h-3 mr-1" />
                        {analyticsQuery.isLoading
                            ? 'Loading catalog summary...'
                            : `${activeServicesCount} active of ${totalServicesCount} total`}
                    </div>
                </div>

                {/* Bookings */}
                <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex flex-col justify-between">
                    <div>
                        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Total Bookings</h3>
                        <div className="text-4xl font-bold text-gray-900">
                            {dashboardQuery.isLoading ? '--' : totalBookingsCount}
                        </div>
                    </div>
                    <div className="flex items-center text-xs font-medium text-emerald-600 mt-4">
                        <Calendar className="w-3 h-3 mr-1" />
                        {dashboardQuery.isLoading
                            ? 'Loading bookings...'
                            : `${completedBookingsCount} completed · ${activeBookingsCount} active`}
                    </div>
                </div>

                {/* Monthly Revenue (Net Provider Earnings after Commission) */}
                <div className="bg-indigo-600 rounded-xl p-6 shadow-sm flex flex-col justify-between relative overflow-hidden text-white">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-5 rounded-full -mr-10 -mt-10 pointer-events-none"></div>
                    <div className="absolute bottom-0 right-10 w-24 h-24 bg-white opacity-5 rounded-lg rotate-12 pointer-events-none"></div>

                    <div className="relative z-10">
                        <h3 className="text-xs font-semibold text-indigo-100 uppercase tracking-wider mb-2">Monthly Net Revenue</h3>
                        <div className="text-4xl font-bold mb-2">
                            {dashboardQuery.isLoading ? '₹--' : formatCurrency(latestMonthlyEarnings)}
                        </div>
                        <p className="text-xs text-indigo-100 w-4/5">
                            Net provider earnings this month after platform commission.
                        </p>
                    </div>
                    <div className="mt-4 relative z-10 flex justify-end">
                        <button
                            type="button"
                            onClick={() => navigate('/provider/dashboard/wallet')}
                            className="px-4 py-1.5 text-sm font-medium text-indigo-600 bg-white rounded-md shadow-sm hover:bg-gray-50 transition-colors cursor-pointer"
                        >
                            View Payouts
                        </button>
                    </div>
                </div>
            </div>

            {/* Tabs and Filters */}
            <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                {/* Tabs */}
                <div className="flex bg-indigo-50/50 p-1 rounded-md border border-gray-100">
                    {tabs.map(tab => (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => {
                                setActiveTab(tab);
                                setPage(1);
                            }}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === tab
                                ? 'bg-white text-indigo-600 shadow-sm border border-gray-200'
                                : 'text-gray-500 hover:text-gray-900'
                                }`}
                        >
                            {tab}
                        </button>
                    ))}
                </div>

                {/* Filters */}
                <div className="flex gap-3">
                    <button className="flex items-center px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-md hover:bg-gray-50 shadow-sm">
                        <Filter className="w-4 h-4 mr-2 text-gray-500" />
                        Categories
                        <ChevronDown className="w-4 h-4 ml-2 text-gray-500" />
                    </button>
                </div>
            </div>

            {/* Services Grid */}
            {isLoading ? (
                <div className="flex justify-center items-center py-20 text-gray-500">
                    Loading your services...
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                    {services.map((service) => (
                        <div key={service.id || service._id} className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm flex flex-col">
                            <div className="relative mb-4 h-40 bg-gray-100 rounded-lg overflow-hidden shrink-0">
                                {service.media && service.media.length > 0 ? (
                                    <PresignedImage
                                        src={service.media[0]}
                                        alt={service.name}
                                        className="w-full h-full object-cover"
                                        fallbackIcon={
                                            <div className="w-full h-full bg-gradient-to-br from-slate-100 to-gray-200 flex items-center justify-center text-gray-400">
                                                <Wrench className="w-8 h-8" />
                                            </div>
                                        }
                                    />
                                ) : (
                                    <div className="w-full h-full bg-gradient-to-br from-slate-100 to-gray-200 flex items-center justify-center text-gray-400">
                                        <Wrench className="w-8 h-8" />
                                    </div>
                                )}
                                <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs text-gray-700 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm z-10">
                                    Service
                                </div>
                            </div>

                            <div className="flex justify-between items-start mb-2">
                                <h3 className="font-bold text-lg text-gray-900 leading-tight w-2/3">{service.name}</h3>
                                <div className="flex items-center">
                                    <span className={`text-xs font-semibold mr-2 ${service.status === 'BLOCKED' ? 'text-rose-600' : ''}`}>{service.status === 'ACTIVE' ? 'Active' : service.status === 'BLOCKED' ? 'Blocked' : 'Draft'}</span>
                                    <div className={`w-9 h-5 flex items-center rounded-full p-1 cursor-pointer transition-colors ${service.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-gray-300'}`}>
                                        <div className={`bg-white w-3 h-3 rounded-full shadow-md transform transition-transform duration-300 ${service.status === 'ACTIVE' ? 'translate-x-4' : ''}`}></div>
                                    </div>
                                    <Link to={`/provider/dashboard/services/edit/${service.id || service._id}`} className="ml-3 text-gray-400 hover:text-indigo-600 transition-colors">
                                        <Edit className="w-4 h-4" />
                                    </Link>
                                </div>
                            </div>

                            <p className="text-sm text-gray-500 mb-6 flex-grow line-clamp-3">
                                {service.description || "No description provided."}
                            </p>
                            {service.status === 'BLOCKED' && service.blockReason && (
                                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                                    <span className="font-semibold">Blocked by admin:</span> {service.blockReason}
                                </div>
                            )}

                            <div className="flex justify-between items-end border-t border-gray-100 pt-4 mt-auto">
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                                        Price ({service.pricingType || "FLAT_FEE"})
                                    </span>
                                    <span className="text-indigo-600 font-bold text-lg">₹{service.startingPrice || 0}</span>
                                </div>

                                <div className="flex flex-col items-end">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                                        Views
                                    </span>
                                    <div className="flex items-center font-bold text-sm text-gray-800">
                                        <Eye className="w-3.5 h-3.5 text-indigo-500 mr-1" />
                                        {(service.views ?? 0).toLocaleString('en-IN')}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}

                    {/* Add Another Service Card */}
                    <Link to="/provider/dashboard/services/new" className="block rounded-xl border-2 border-dashed border-gray-300 bg-gray-50/50 p-6 flex flex-col items-center justify-center text-center hover:bg-gray-50 transition-colors cursor-pointer w-full h-full min-h-[350px]">
                        <button className="w-12 h-12 rounded-full border border-indigo-200 bg-white flex items-center justify-center mb-4 text-indigo-600 shadow-sm hover:shadow transition-shadow">
                            <Plus className="w-6 h-6" />
                        </button>
                        <h3 className="text-lg font-bold text-gray-700 mb-2">Add Another Service</h3>
                        <p className="text-sm text-gray-500 px-4">Expand your business by offering new skills to your client base.</p>
                    </Link>
                </div>
            )}

            {/* Pagination Controls */}
            {!isLoading && totalPages > 1 && (
                <div className="flex justify-center items-center gap-4 mb-8">
                    <button
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className="p-2 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <ChevronLeft className="w-5 h-5 text-gray-600" />
                    </button>
                    <span className="text-sm font-medium text-gray-700">
                        Page {page} of {totalPages}
                    </span>
                    <button
                        onClick={() => setPage((p) => (p < totalPages ? p + 1 : p))}
                        disabled={page === totalPages}
                        className="p-2 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <ChevronRight className="w-5 h-5 text-gray-600" />
                    </button>
                </div>
            )}

            {/* Service Analytics section */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden mb-8">
                <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Service Analytics</h2>
                        <p className="text-xs text-gray-500 mt-1">
                            Tracks profile visits, catalog visibility, direct service requests, and net earnings after commission.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                        <div className="px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200">
                            <span className="text-gray-500">Profile Visits:</span>{' '}
                            <span className="font-bold text-gray-900">
                                {(catalogAnalytics?.profileViews ?? 0).toLocaleString('en-IN')}
                            </span>
                        </div>
                        <div className="px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200">
                            <span className="text-gray-500">Direct Requests:</span>{' '}
                            <span className="font-bold text-gray-900">
                                {(catalogAnalytics?.totalDirectRequests ?? 0).toLocaleString('en-IN')}
                            </span>
                        </div>
                        <div className="px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-100">
                            <span className="text-indigo-600">Profile Conversion:</span>{' '}
                            <span className="font-bold text-indigo-700">
                                {catalogAnalytics?.overallConversionRate ?? 0}%
                            </span>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-white border-b border-gray-200">
                                <th className="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Service Name</th>
                                <th className="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Conversion</th>
                                <th className="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Views</th>
                                <th className="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Earnings (MTD)</th>
                                <th className="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {analyticsQuery.isLoading ? (
                                <tr>
                                    <td colSpan={5} className="py-8 px-6 text-center text-sm text-gray-500">
                                        Loading catalog analytics...
                                    </td>
                                </tr>
                            ) : analyticsRows.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-8 px-6 text-center text-sm text-gray-500">
                                        No catalog services available yet. Create a service to start tracking visibility and conversion.
                                    </td>
                                </tr>
                            ) : (
                                analyticsRows.map((item) => {
                                    const styles = statusBadgeStyles(item.performanceTag);
                                    const barWidth = Math.min(100, Math.max(0, item.conversionRate));
                                    return (
                                        <tr key={item.serviceId} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="py-4 px-6">
                                                <div className="font-medium text-gray-900 text-sm mb-0.5">{item.name}</div>
                                                <div className="text-xs text-gray-500">{item.categoryName}</div>
                                            </td>
                                            <td className="py-4 px-6">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-24 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                                        <div className={`h-full ${styles.bar}`} style={{ width: `${barWidth}%` }}></div>
                                                    </div>
                                                    <span className="text-xs text-gray-600 font-medium">
                                                        {item.conversionRate}% ({item.directRequestsCount})
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 text-sm text-gray-700 font-medium">
                                                {item.views.toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-4 px-6 text-sm text-gray-900 font-medium">
                                                {formatCurrency(item.mtdNetEarnings)}
                                            </td>
                                            <td className="py-4 px-6">
                                                <span className={`inline-flex px-2 py-1 text-[10px] font-bold rounded uppercase tracking-wider ${styles.badge}`}>
                                                    {item.performanceTag}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
