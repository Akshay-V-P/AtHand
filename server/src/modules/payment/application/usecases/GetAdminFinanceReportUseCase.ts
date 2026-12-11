import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import {
    AdminFinanceReportScope,
    ICommissionLedgerRepository,
    PlatformFinancialSummary,
    ReportLedgerResult,
    ReportTopProvidersResult,
    TopProvidersSortBy,
} from "../../domain/interfaces/ICommissionLedgerRepository";

export interface AdminFinanceReportInput {
    scope?: AdminFinanceReportScope;
    categoryId?: string;
    providerId?: string;
    status?: string;
    search?: string;
    providerSearch?: string;
    sortBy?: TopProvidersSortBy;
    startDate?: Date;
    endDate?: Date;
}

export interface AdminFinanceReportResult {
    generatedAt: string;
    scope: AdminFinanceReportScope;
    summary: PlatformFinancialSummary;
    ledger?: ReportLedgerResult;
    topProviders?: ReportTopProvidersResult;
}

/**
 * Aggregates period financial KPIs alongside unpaginated filtered ledger and/or
 * top-provider datasets for admin PDF report export.
 */
export class GetAdminFinanceReportUseCase
    implements IUsecase<AdminFinanceReportInput, AdminFinanceReportResult>
{
    constructor(private readonly commissionLedgerRepository: ICommissionLedgerRepository) {}

    async execute(input: AdminFinanceReportInput): Promise<AdminFinanceReportResult> {
        const scope: AdminFinanceReportScope = input.scope || "all";
        const includeLedger = scope === "all" || scope === "ledger";
        const includeProviders = scope === "all" || scope === "providers";

        const [summary, ledger, topProviders] = await Promise.all([
            this.commissionLedgerRepository.getFinancialSummary(input.startDate, input.endDate),
            includeLedger
                ? this.commissionLedgerRepository.findAllForReport({
                      categoryId: input.categoryId,
                      providerId: input.providerId,
                      status: input.status,
                      search: input.search,
                      startDate: input.startDate,
                      endDate: input.endDate,
                  })
                : Promise.resolve(undefined),
            includeProviders
                ? this.commissionLedgerRepository.getTopProvidersForReport({
                      search: input.providerSearch,
                      sortBy: input.sortBy || "providerEarnings",
                      startDate: input.startDate,
                      endDate: input.endDate,
                  })
                : Promise.resolve(undefined),
        ]);

        return {
            generatedAt: new Date().toISOString(),
            scope,
            summary,
            ...(ledger ? { ledger } : {}),
            ...(topProviders ? { topProviders } : {}),
        };
    }
}
