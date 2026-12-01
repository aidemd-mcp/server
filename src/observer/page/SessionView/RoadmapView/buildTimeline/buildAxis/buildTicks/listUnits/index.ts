import type { TimelineUnit } from "@/observer/page/types/index.js";
import toDayText from "@/observer/page/SessionView/RoadmapView/days/toDayText/index.js";
import findUnit from "../../shared/findUnit/index.js";

/** One calendar unit inside the axis: its `key`, the `start` and `end` day numbers cut at the axis ends. */
export type UnitSpan = { key: string; start: number; end: number };

/** The unit's identity: a week by its Monday, a month by `YYYY-MM`, a quarter by `YYYY-Qn`, a year by `YYYY`. */
function keyUnit({ start, unit }: { start: number; unit: TimelineUnit }): string {
	const text = toDayText(start);
	if (unit === "week") return text;
	if (unit === "month") return text.slice(0, 7);
	if (unit === "year") return text.slice(0, 4);
	return `${text.slice(0, 4)}-Q${Math.floor((Number(text.slice(5, 7)) - 1) / 3) + 1}`;
}

/**
 * Every week, month, quarter or year that touches the days `first` to `last` (day numbers, both
 * included), in order, each cut at the axis ends so a tick never reaches past the axis.
 */
export default function listUnits({ first, last, unit }: { first: number; last: number; unit: TimelineUnit }): UnitSpan[] {
	const units: UnitSpan[] = [];
	for (let day = first; day <= last; ) {
		const found = findUnit({ day, unit });
		const start = Math.max(found.start, first);
		units.push({ key: keyUnit({ start: found.start, unit }), start, end: Math.min(found.end, last) });
		day = found.end + 1;
	}
	return units;
}
