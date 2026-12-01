import type { TimelineUnit } from "@/observer/page/types/index.js";

const MS_PER_DAY = 86_400_000;

/**
 * The first and last day (as day numbers) of the week (Monday to Sunday), month, quarter or year that
 * holds `day`: what the axis widens to and what its ticks are cut along.
 */
export default function findUnit({ day, unit }: { day: number; unit: TimelineUnit }): { start: number; end: number } {
	if (unit === "week") {
		// 1970-01-01 was a Thursday, the fourth day of a Monday-first week.
		const sinceMonday = (((day + 3) % 7) + 7) % 7;
		return { start: day - sinceMonday, end: day - sinceMonday + 6 };
	}
	const date = new Date(day * MS_PER_DAY);
	const year = date.getUTCFullYear();
	const month = date.getUTCMonth();
	const first = unit === "month" ? month : unit === "quarter" ? Math.floor(month / 3) * 3 : 0;
	const length = unit === "month" ? 1 : unit === "quarter" ? 3 : 12;
	return {
		start: Date.UTC(year, first, 1) / MS_PER_DAY,
		end: Date.UTC(year, first + length, 0) / MS_PER_DAY,
	};
}
