export interface UpdateCategoryDTO {
    id: string;
    name: string;
    description: string;
    commissionPercentage: number;
    slug: string;
    icon: string;
    minTravelFee?: number;
    maxTravelFee?: number;
    minDiagnosticFee?: number;
    maxDiagnosticFee?: number;
}