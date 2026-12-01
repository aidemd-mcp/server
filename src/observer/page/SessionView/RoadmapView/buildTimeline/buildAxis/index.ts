import type { RoadmapAxisSprint } from "@/types/index.js";
import type { TimelineAxis, TimelineScale, TimelineUnit } from "@/observer/page/types/index.js";
import toDayNumber from "@/observer/page/SessionView/RoadmapView/days/toDayNumber/index.js";
import toDayText from "@/observer/page/SessionView/RoadmapView/days/toDayText/index.js";
import buildTicks from "./buildTicks/index.js";
import layLabels from "./layLabels/index.js";
import findUnit from "./shared/findUnit/index.js";

/** Pixels one day takes at each scale, on every screen. */
const PX_PER_DAY: Record<TimelineScale, number> = { weeks: 20, months: 5, quarters: 2 };

/** The unit the axis is widened to at each scale. */
const WIDEN_TO: Record<TimelineScale, TimelineUnit> = { weeks: "week", months: "month", quarters: "quarter" };

/**
 * The timeline's time axis for a scale. It runs from the earlier of today and the first dated
 * sprint's start to the later of today and the last end, over every dated sprint whatever the
 * filters hide, widened to whole weeks, months or quarters (today's own unit when no sprint is
 * dated). Ticks, sprint labels and today's line are laid on it in pixels.
 */
export default function buildAxis({
	sprints,
	today,
	scale,
}: {
	sprints: readonly RoadmapAxisSprint[];
	today: string;
	scale: TimelineScale;
}): TimelineAxis {
	const todayDay = toDayNumber(today);
	const starts = sprints.map((sprint) => toDayNumber(sprint.start));
	const ends = sprints.map((sprint) => toDayNumber(sprint.end));
	const unit = WIDEN_TO[scale];
	const firstDay = findUnit({ day: Math.min(todayDay, ...starts), unit }).start;
	const lastDay = findUnit({ day: Math.max(todayDay, ...ends), unit }).end;
	const pxPerDay = PX_PER_DAY[scale];
	const first = toDayText(firstDay);
	const last = toDayText(lastDay);
	return {
		first,
		last,
		pxPerDay,
		width: (lastDay - firstDay + 1) * pxPerDay,
		...buildTicks({ first, last, scale, pxPerDay }),
		...layLabels({ sprints, first, pxPerDay, today }),
		todayLeft: (todayDay - firstDay) * pxPerDay + pxPerDay / 2,
	};
}
