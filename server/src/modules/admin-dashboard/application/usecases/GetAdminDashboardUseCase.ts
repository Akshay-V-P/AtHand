import { resolveFinanceDateRange } from "../../../payment/application/utils/FinanceDateRange";
import {
    AdminDashboardDTO,
    AdminDashboardPeriod,
    GetAdminDashboardQueryInput,
    RevenueChartGranularity,
} from "../dtos/AdminDashboardDTO";
import { FetchAdminDashboardParams } from "../../infrastructure/database/queries/adminDashboardQuery";

const VALID_PERIODS = new Set<AdminDashboardPeriod>(["ALL", "WEEK", "MONTH", "YEAR"]);

export class GetAdminDashboardUseCase {
    constructor(
        private readonly dashboardFetcher: (
            params: FetchAdminDashboardParams
        ) => Promise<AdminDashboardDTO>
    ) {}

    async execute(input: GetAdminDashboardQueryInput): Promise<AdminDashboardDTO> {
        const rawPeriod =
            typeof input.period === "string" && input.period.trim()
                ? input.period.trim().toUpperCase()
                : "MONTH";

        const period: AdminDashboardPeriod = VALID_PERIODS.has(
            rawPeriod as AdminDashboardPeriod
        )
            ? (rawPeriod as AdminDashboardPeriod)
            : "MONTH";

        const rawGranularity =
            typeof input.granularity === "string" && input.granularity.trim()
                ? input.granularity.trim().toLowerCase()
                : "monthly";

        const granularity: RevenueChartGranularity =
            rawGranularity === "weekly" ? "weekly" : "monthly";

        const { startDate, endDate } = resolveFinanceDateRange(
            input.startDate,
            input.endDate,
            period
        );

        return this.dashboardFetcher({
            period,
            granularity,
            startDate,
            endDate,
        });
    }
}
