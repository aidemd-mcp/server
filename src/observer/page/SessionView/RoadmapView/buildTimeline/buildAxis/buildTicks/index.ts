import type { TimelineScale, TimelineTick } from "@/observer/page/types/index.js";
import toDayNumber from "@/observer/page/SessionView/RoadmapView/days/toDayNumber/index.js";
import listUnits, { type UnitSpan } from "./listUnits/index.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The month a `YYYY-MM` key names, as `Dec`. */
function nameMonth(key: string): string {
	return MONTHS[Number(key.slice(5, 7)) - 1];
}

/** Lays units on the axis as ticks: `left` and `width` in px from the axis' first day. */
function toTicks({
	units,
	first,
	pxPerDay,
	label,
}: {
	units: UnitSpan[];
	first: number;
	pxPerDay: number;
	label: (key: string) => string;
}): TimelineTick[] {
	return units.map((unit) => ({
		key: unit.key,
		label: label(unit.key),
		left: (unit.start - first) * pxPerDay,
		width: (unit.end - unit.start + 1) * pxPerDay,
	}));
}

/**
 * The axis' two tick rows for a scale, cut at the axis ends. Weeks: months over weeks labelled by
 * their Monday's day. Months: years over month names. Quarters: years over `Q1` to `Q4`.
 */
export default function buildTicks({
	first,
	last,
	scale,
	pxPerDay,
}: {
	first: string;
	last: string;
	scale: TimelineScale;
	pxPerDay: number;
}): { major: TimelineTick[]; minor: TimelineTick[] } {
	const from = toDayNumber(first);
	const to = toDayNumber(last);
	const lay = (unit: "week" | "month" | "quarter" | "year", label: (key: string) => string) =>
		toTicks({ units: listUnits({ first: from, last: to, unit }), first: from, pxPerDay, label });
	if (scale === "weeks") {
		return {
			major: lay("month", (key) => `${nameMonth(key)} ${key.slice(0, 4)}`),
			minor: lay("week", (key) => String(Number(key.slice(8)))),
		};
	}
	const years = lay("year", (key) => key);
	if (scale === "months") return { major: years, minor: lay("month", nameMonth) };
	return { major: years, minor: lay("quarter", (key) => key.slice(5)) };
}
