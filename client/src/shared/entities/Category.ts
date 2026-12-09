import type { CategoryStatus } from "../enums/CategoryStatus";

export interface Category {
    id: string;
    name: string;
    description?: string;
    commissionPercentage: number;
    slug?: string;
    icon?: string;
    status: CategoryStatus;
    subCategoryCount: number;
    activeProvidersCount: number;
    minTravelFee?: number;
    maxTravelFee?: number;
    minDiagnosticFee?: number;
    maxDiagnosticFee?: number;
}