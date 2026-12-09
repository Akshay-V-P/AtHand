import { CategoryStatus } from "../enums/CategoryStatus";

export class Category{
    constructor(
        public readonly name: string,
        public readonly description:string,
        public readonly commissionPercentage: number,
        public readonly slug: string,
        public readonly icon: string,
        public readonly status: CategoryStatus,
        public readonly id?:string,
        public readonly minTravelFee: number = 0,
        public readonly maxTravelFee: number = 5000,
        public readonly minDiagnosticFee: number = 0,
        public readonly maxDiagnosticFee: number = 5000,
    ){}
}