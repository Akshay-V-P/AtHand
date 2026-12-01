import type { FinancePeriod } from "../types/finance";

export interface FinancePeriodRange {
    startDate?: string;
    endDate?: string;
    label: string;
}

/**
 * Computes local-timezone ISO date boundaries and a display label for
 * `ALL`, `WEEK`, `MONTH`, or `YEAR` filters with optional negative period stepping (`offset <= 0`).
 */
export function getFinancePeriodRange(
    period: FinancePeriod,
    offset: number = 0,
    now: Date = new Date()
): FinancePeriodRange {
    const safeOffset = Math.min(0, offset);

    if (period === "ALL") {
        return { label: "All Time" };
    }

    if (period === "WEEK") {
        const day = now.getDay();
        const diffToMonday = day === 0 ? -6 : 1 - day;
        const start = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() + diffToMonday + safeOffset * 7,
            0,
            0,
            0,
            0
        );
        const end = new Date(
            start.getFullYear(),
            start.getMonth(),
            start.getDate() + 6,
            23,
            59,
            59,
            999
        );
        const fmt = new Intl.DateTimeFormat("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
        return {
            startDate: start.toISOString(),
            endDate: end.toISOString(),
            label: `${fmt.format(start)} – ${fmt.format(end)}`,
        };
    }

    if (period === "MONTH") {
        const start = new Date(now.getFullYear(), now.getMonth() + safeOffset, 1, 0, 0, 0, 0);
        const end = new Date(
            start.getFullYear(),
            start.getMonth() + 1,
            0,
            23,
            59,
            59,
            999
        );
        const fmt = new Intl.DateTimeFormat("en-IN", {
            month: "long",
            year: "numeric",
        });
        return {
            startDate: start.toISOString(),
            endDate: end.toISOString(),
            label: fmt.format(start),
        };
    }

    // YEAR
    const targetYear = now.getFullYear() + safeOffset;
    const start = new Date(targetYear, 0, 1, 0, 0, 0, 0);
    const end = new Date(targetYear, 11, 31, 23, 59, 59, 999);
    return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        label: String(targetYear),
    };
}
