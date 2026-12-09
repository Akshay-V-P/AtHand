import { BadRequestError } from "../../../../shared/errors/BadRequestError";

export type FinancePeriod = "ALL" | "WEEK" | "MONTH" | "YEAR";

export interface ResolvedDateRange {
    startDate?: Date;
    endDate?: Date;
}

const VALID_PERIODS = new Set<FinancePeriod>(["ALL", "WEEK", "MONTH", "YEAR"]);

/**
 * Resolves and validates explicit `startDate`/`endDate` query parameters or a fallback
 * `period` preset (`ALL`, `WEEK`, `MONTH`, `YEAR`) into concrete Date bounds.
 */
export function resolveFinanceDateRange(
    rawStartDate?: unknown,
    rawEndDate?: unknown,
    rawPeriod?: unknown,
    now: Date = new Date()
): ResolvedDateRange {
    const startStr = typeof rawStartDate === "string" && rawStartDate.trim() ? rawStartDate.trim() : undefined;
    const endStr = typeof rawEndDate === "string" && rawEndDate.trim() ? rawEndDate.trim() : undefined;

    if (startStr || endStr) {
        const startDate = startStr ? new Date(startStr) : undefined;
        const endDate = endStr ? new Date(endStr) : undefined;

        if (startDate && Number.isNaN(startDate.getTime())) {
            throw new BadRequestError("Invalid startDate query parameter");
        }
        if (endDate && Number.isNaN(endDate.getTime())) {
            throw new BadRequestError("Invalid endDate query parameter");
        }
        if (startDate && endDate && startDate.getTime() > endDate.getTime()) {
            throw new BadRequestError("startDate must be before or equal to endDate");
        }

        return { startDate, endDate };
    }

    if (typeof rawPeriod === "string" && rawPeriod.trim()) {
        const normalized = rawPeriod.trim().toUpperCase() as FinancePeriod;
        if (!VALID_PERIODS.has(normalized)) {
            throw new BadRequestError("Invalid period query parameter; expected ALL, WEEK, MONTH, or YEAR");
        }

        if (normalized === "ALL") {
            return {};
        }

        if (normalized === "WEEK") {
            const day = now.getDay();
            const diffToMonday = day === 0 ? -6 : 1 - day;
            const startDate = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() + diffToMonday,
                0,
                0,
                0,
                0
            );
            const endDate = new Date(
                startDate.getFullYear(),
                startDate.getMonth(),
                startDate.getDate() + 6,
                23,
                59,
                59,
                999
            );
            return { startDate, endDate };
        }

        if (normalized === "MONTH") {
            const startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
            const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
            return { startDate, endDate };
        }

        // YEAR
        const startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
        const endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
        return { startDate, endDate };
    }

    return {};
}
