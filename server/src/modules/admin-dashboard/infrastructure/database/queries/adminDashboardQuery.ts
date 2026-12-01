import UserModel from "../../../../auth/infrastructure/database/models/UserModel";
import CategoryModel from "../../../../category/infrastructure/database/models/CategoryModel";
import { OrderModel } from "../../../../order/infrastructure/database/models/OrderModel";
import { PlatformCommissionLedgerModel } from "../../../../payment/infrastructure/database/models/PlatformCommissionLedgerModel";
import ProviderServiceModel from "../../../../provider-service/infrastructure/database/models/ProviderServiceModel";
import ProviderModel from "../../../../provider/infrastructure/database/models/ProviderModel";
import {
    AdminCategoryShareItem,
    AdminDashboardDTO,
    AdminDashboardPeriod,
    AdminDashboardRevenuePoint,
    AdminRecentActivityItem,
    RevenueChartGranularity,
} from "../../../application/dtos/AdminDashboardDTO";

interface LedgerBucketInput {
    grossAmount?: number;
    commissionAmount?: number;
    createdAt?: Date | string;
}

const CATEGORY_PALETTE = [
    "#2563eb", // blue-600
    "#4f46e5", // indigo-600
    "#06b6d4", // cyan-500
    "#10b981", // emerald-500
    "#94a3b8", // slate-400 (Other)
];

const roundCurrency = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export const computeRevenueTrendPercent = (
    currentRevenue: number,
    previousRevenue: number,
    hasPeriodBounds: boolean
): number | null => {
    if (!hasPeriodBounds) return null;
    if (previousRevenue > 0) {
        return Math.round(((currentRevenue - previousRevenue) / previousRevenue) * 1000) / 10;
    }
    if (currentRevenue > 0) return 100;
    return 0;
};

export const buildRevenueSeries = (
    entries: LedgerBucketInput[],
    granularity: RevenueChartGranularity,
    referenceDate: Date = new Date()
): AdminDashboardRevenuePoint[] => {
    const monthFormatter = new Intl.DateTimeFormat("en-IN", { month: "short" });
    const fullMonthFormatter = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" });
    const shortDateFormatter = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

    if (granularity === "monthly") {
        const buckets: Array<{
            key: string;
            label: string;
            fullLabel: string;
            grossRevenue: number;
            commissionRevenue: number;
            ordersCount: number;
        }> = [];
        const bucketMap = new Map<string, (typeof buckets)[number]>();

        for (let i = 5; i >= 0; i -= 1) {
            const date = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
            const bucket = {
                key,
                label: monthFormatter.format(date),
                fullLabel: fullMonthFormatter.format(date),
                grossRevenue: 0,
                commissionRevenue: 0,
                ordersCount: 0,
            };
            buckets.push(bucket);
            bucketMap.set(key, bucket);
        }

        for (const entry of entries) {
            if (!entry.createdAt) continue;
            const created = new Date(entry.createdAt);
            if (Number.isNaN(created.getTime())) continue;
            const key = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, "0")}`;
            const bucket = bucketMap.get(key);
            if (!bucket) continue;
            bucket.grossRevenue = roundCurrency(bucket.grossRevenue + Number(entry.grossAmount || 0));
            bucket.commissionRevenue = roundCurrency(
                bucket.commissionRevenue + Number(entry.commissionAmount || 0)
            );
            bucket.ordersCount += 1;
        }

        return buckets.map(({ label, fullLabel, grossRevenue, commissionRevenue, ordersCount }) => ({
            label,
            fullLabel,
            grossRevenue,
            commissionRevenue,
            ordersCount,
        }));
    }

    // Weekly: last 8 weeks (Monday - Sunday)
    const day = referenceDate.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const currentWeekMonday = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate() + diffToMonday,
        0,
        0,
        0,
        0
    );

    const weekBuckets: Array<{
        startMs: number;
        endMs: number;
        label: string;
        fullLabel: string;
        grossRevenue: number;
        commissionRevenue: number;
        ordersCount: number;
    }> = [];

    for (let i = 7; i >= 0; i -= 1) {
        const weekStart = new Date(
            currentWeekMonday.getFullYear(),
            currentWeekMonday.getMonth(),
            currentWeekMonday.getDate() - i * 7,
            0,
            0,
            0,
            0
        );
        const weekEnd = new Date(
            weekStart.getFullYear(),
            weekStart.getMonth(),
            weekStart.getDate() + 6,
            23,
            59,
            59,
            999
        );
        weekBuckets.push({
            startMs: weekStart.getTime(),
            endMs: weekEnd.getTime(),
            label: shortDateFormatter.format(weekStart),
            fullLabel: `${shortDateFormatter.format(weekStart)} – ${shortDateFormatter.format(weekEnd)}`,
            grossRevenue: 0,
            commissionRevenue: 0,
            ordersCount: 0,
        });
    }

    for (const entry of entries) {
        if (!entry.createdAt) continue;
        const createdMs = new Date(entry.createdAt).getTime();
        if (Number.isNaN(createdMs)) continue;
        const target = weekBuckets.find((b) => createdMs >= b.startMs && createdMs <= b.endMs);
        if (!target) continue;
        target.grossRevenue = roundCurrency(target.grossRevenue + Number(entry.grossAmount || 0));
        target.commissionRevenue = roundCurrency(
            target.commissionRevenue + Number(entry.commissionAmount || 0)
        );
        target.ordersCount += 1;
    }

    return weekBuckets.map(({ label, fullLabel, grossRevenue, commissionRevenue, ordersCount }) => ({
        label,
        fullLabel,
        grossRevenue,
        commissionRevenue,
        ordersCount,
    }));
};

export interface FetchAdminDashboardParams {
    period: AdminDashboardPeriod;
    granularity: RevenueChartGranularity;
    startDate?: Date;
    endDate?: Date;
}

const mapProviderStatusBadge = (status: string): { text: string; type: string } => {
    switch (status) {
        case "PENDING":
            return { text: "Pending Approval", type: "Pending" };
        case "ACTIVE":
        case "APPROVED":
            return { text: "Approved", type: "Approved" };
        case "BLOCKED":
            return { text: "Blocked", type: "Blocked" };
        default:
            return { text: status, type: "System" };
    }
};

const mapLedgerStatusBadge = (status: string): { text: string; type: string } => {
    switch (status) {
        case "REFUNDED":
            return { text: "Refunded", type: "Refunded" };
        case "PARTIALLY_REFUNDED":
            return { text: "Partial Refund", type: "Pending" };
        default:
            return { text: "Completed", type: "Completed" };
    }
};

const mapOrderStatusBadge = (status: string): { text: string; type: string } => {
    switch (status) {
        case "COMPLETED":
            return { text: "Completed", type: "Completed" };
        case "CANCELLED":
            return { text: "Cancelled", type: "Refunded" };
        default:
            return { text: status.replace(/_/g, " "), type: "Active" };
    }
};

export const fetchAdminDashboard = async (
    params: FetchAdminDashboardParams
): Promise<AdminDashboardDTO> => {
    const { period, granularity, startDate, endDate } = params;
    const ledgerMatch: Record<string, unknown> = {};
    if (startDate || endDate) {
        const createdFilter: Record<string, Date> = {};
        if (startDate) createdFilter.$gte = startDate;
        if (endDate) createdFilter.$lte = endDate;
        ledgerMatch.createdAt = createdFilter;
    }

    const hasPeriodBounds = Boolean(startDate && endDate);
    let previousMatch: Record<string, unknown> | null = null;
    if (startDate && endDate) {
        const spanMs = Math.max(1, endDate.getTime() - startDate.getTime());
        const prevEnd = new Date(startDate.getTime() - 1);
        const prevStart = new Date(prevEnd.getTime() - spanMs);
        previousMatch = {
            createdAt: {
                $gte: prevStart,
                $lte: prevEnd,
            },
        };
    }

    const referenceDate = endDate && endDate.getTime() < Date.now() ? endDate : new Date();
    const chartStart =
        granularity === "monthly"
            ? new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 5, 1, 0, 0, 0, 0)
            : new Date(
                  referenceDate.getFullYear(),
                  referenceDate.getMonth(),
                  referenceDate.getDate() - 56,
                  0,
                  0,
                  0,
                  0
              );

    const [
        currentRevenueAgg,
        previousRevenueAgg,
        chartEntries,
        activeProvidersCount,
        totalProvidersCount,
        pendingApprovalsCount,
        topCityAgg,
        activeUsersCount,
        totalUsersCount,
        verifiedUsersCount,
        activeCategories,
        serviceCategoryAgg,
        recentProviders,
        recentLedger,
        recentOrders,
    ] = await Promise.all([
        PlatformCommissionLedgerModel.aggregate<{
            _id: null;
            totalGrossRevenue: number;
            totalCommissionRevenue: number;
            settledOrdersCount: number;
        }>([
            { $match: ledgerMatch },
            {
                $group: {
                    _id: null,
                    totalGrossRevenue: { $sum: { $ifNull: ["$grossAmount", 0] } },
                    totalCommissionRevenue: { $sum: { $ifNull: ["$commissionAmount", 0] } },
                    settledOrdersCount: { $sum: 1 },
                },
            },
        ]),
        previousMatch
            ? PlatformCommissionLedgerModel.aggregate<{ _id: null; totalGrossRevenue: number }>([
                  { $match: previousMatch },
                  {
                      $group: {
                          _id: null,
                          totalGrossRevenue: { $sum: { $ifNull: ["$grossAmount", 0] } },
                      },
                  },
              ])
            : Promise.resolve([]),
        PlatformCommissionLedgerModel.find({
            createdAt: {
                $gte: chartStart,
                ...(endDate ? { $lte: endDate } : {}),
            },
        })
            .select("grossAmount commissionAmount createdAt")
            .lean<LedgerBucketInput[]>(),
        ProviderModel.countDocuments({ status: { $in: ["ACTIVE", "APPROVED"] } }),
        ProviderModel.countDocuments({}),
        ProviderModel.countDocuments({ status: "PENDING" }),
        ProviderModel.aggregate<{ _id: string; count: number }>([
            {
                $match: {
                    status: { $in: ["ACTIVE", "APPROVED"] },
                    "location.address.city": { $nin: [null, ""] },
                },
            },
            {
                $group: {
                    _id: "$location.address.city",
                    count: { $sum: 1 },
                },
            },
            { $sort: { count: -1 } },
            { $limit: 1 },
        ]),
        UserModel.countDocuments({ status: "ACTIVE", role: { $ne: "ADMIN" } }),
        UserModel.countDocuments({ role: { $ne: "ADMIN" } }),
        UserModel.countDocuments({ isVerified: true, role: { $ne: "ADMIN" } }),
        CategoryModel.find({ status: "ACTIVE" }).select("name").lean<Array<{ _id: unknown; name: string }>>(),
        ProviderServiceModel.aggregate<{ _id: unknown; count: number }>([
            { $match: { status: "ACTIVE" } },
            { $group: { _id: "$categoryId", count: { $sum: 1 } } },
        ]),
        ProviderModel.find({})
            .select("businessName status location.address.city location.address.state createdAt")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        PlatformCommissionLedgerModel.find({})
            .select("orderNumber grossAmount commissionAmount categoryName status createdAt")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        OrderModel.find({})
            .select("orderNumber status finalAmount initialQuoteAmount appointment.serviceAddress createdAt")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
    ]);

    const currentTotals = currentRevenueAgg[0] ?? {
        totalGrossRevenue: 0,
        totalCommissionRevenue: 0,
        settledOrdersCount: 0,
    };
    const previousTotals = previousRevenueAgg[0] ?? { totalGrossRevenue: 0 };

    const totalGrossRevenue = roundCurrency(Number(currentTotals.totalGrossRevenue || 0));
    const totalCommissionRevenue = roundCurrency(Number(currentTotals.totalCommissionRevenue || 0));
    const revenueTrendPercent = computeRevenueTrendPercent(
        totalGrossRevenue,
        Number(previousTotals.totalGrossRevenue || 0),
        hasPeriodBounds
    );

    const revenueSeries = buildRevenueSeries(chartEntries || [], granularity, referenceDate);

    // Categories share breakdown
    const serviceCountMap = new Map<string, number>();
    for (const row of serviceCategoryAgg) {
        if (row._id) {
            serviceCountMap.set(String(row._id), Number(row.count || 0));
        }
    }

    const rawCategoryItems = activeCategories
        .map((cat) => ({
            categoryId: String(cat._id),
            name: cat.name,
            serviceCount: serviceCountMap.get(String(cat._id)) ?? 0,
        }))
        .sort((a, b) => b.serviceCount - a.serviceCount);

    const totalCategorizedServices = rawCategoryItems.reduce(
        (sum, item) => sum + item.serviceCount,
        0
    );

    const topCategories = rawCategoryItems.slice(0, 4);
    const tailCategories = rawCategoryItems.slice(4);
    const tailServiceCount = tailCategories.reduce((sum, item) => sum + item.serviceCount, 0);

    const categoryShares: AdminCategoryShareItem[] = topCategories.map((item, idx) => ({
        categoryId: item.categoryId,
        name: item.name,
        serviceCount: item.serviceCount,
        percentage:
            totalCategorizedServices > 0
                ? Math.round((item.serviceCount / totalCategorizedServices) * 100)
                : 0,
        color: CATEGORY_PALETTE[idx % (CATEGORY_PALETTE.length - 1)],
    }));

    if (tailServiceCount > 0) {
        categoryShares.push({
            categoryId: "other",
            name: "Other",
            serviceCount: tailServiceCount,
            percentage:
                totalCategorizedServices > 0
                    ? Math.max(
                          0,
                          100 -
                              categoryShares.reduce((sum, item) => sum + item.percentage, 0)
                      )
                    : 0,
            color: CATEGORY_PALETTE[CATEGORY_PALETTE.length - 1],
        });
    }

    // Recent Activity Feed
    const activityItems: Array<AdminRecentActivityItem & { sortMs: number }> = [];

    for (const prov of recentProviders) {
        const badge = mapProviderStatusBadge(String(prov.status));
        const city = prov.location?.address?.city;
        const state = prov.location?.address?.state;
        const locationLabel = [city, state].filter(Boolean).join(", ") || "Platform";
        const ts = prov.createdAt ? new Date(prov.createdAt) : new Date();
        activityItems.push({
            id: `provider-${String(prov._id)}`,
            actionDetails:
                prov.status === "PENDING"
                    ? `Provider '${prov.businessName}' awaiting approval`
                    : `Provider '${prov.businessName}' registered`,
            entity: "Provider",
            location: locationLabel,
            timestamp: ts.toISOString(),
            status: badge.text,
            statusType: badge.type,
            targetRoute: "/admin/provider-management",
            sortMs: ts.getTime(),
        });
    }

    for (const ledger of recentLedger) {
        const badge = mapLedgerStatusBadge(String(ledger.status));
        const ts = ledger.createdAt ? new Date(ledger.createdAt) : new Date();
        const orderRef = ledger.orderNumber ? `Order #${ledger.orderNumber}` : "Order payment";
        activityItems.push({
            id: `ledger-${String(ledger._id)}`,
            actionDetails:
                ledger.status === "REFUNDED"
                    ? `Refund recorded on ${orderRef}`
                    : `${orderRef} settled (₹${Number(ledger.grossAmount || 0).toLocaleString("en-IN")})`,
            entity: "Transaction",
            location: ledger.categoryName || "Marketplace",
            timestamp: ts.toISOString(),
            status: badge.text,
            statusType: badge.type,
            targetRoute: "/admin/transactions",
            sortMs: ts.getTime(),
        });
    }

    for (const order of recentOrders) {
        const badge = mapOrderStatusBadge(String(order.status));
        const ts = order.createdAt ? new Date(order.createdAt) : new Date();
        const addr = order.appointment?.serviceAddress as { city?: string; district?: string } | undefined;
        const locationLabel = addr?.city || addr?.district || "On-site";
        activityItems.push({
            id: `order-${String(order._id)}`,
            actionDetails: `Booking #${order.orderNumber} (${String(order.status).replace(/_/g, " ").toLowerCase()})`,
            entity: "Order",
            location: locationLabel,
            timestamp: ts.toISOString(),
            status: badge.text,
            statusType: badge.type,
            targetRoute: "/admin/transactions",
            sortMs: ts.getTime(),
        });
    }

    activityItems.sort((a, b) => b.sortMs - a.sortMs);

    return {
        period,
        granularity,
        kpis: {
            totalGrossRevenue,
            totalCommissionRevenue,
            revenueTrendPercent,
            settledOrdersCount: Number(currentTotals.settledOrdersCount || 0),
            activeProvidersCount,
            totalProvidersCount,
            topProviderLocation: topCityAgg[0]?._id || "All Regions",
            activeUsersCount,
            totalUsersCount,
            verifiedUsersCount,
            pendingApprovalsCount,
        },
        revenueSeries,
        categoriesBreakdown: {
            totalActiveCategories: activeCategories.length,
            totalCategorizedServices,
            items: categoryShares,
        },
        recentActivity: activityItems.slice(0, 8).map(({ sortMs: _omit, ...item }) => item),
    };
};
