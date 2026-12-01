import type { TimelineAxis } from "@/observer/page/types/index.js";
import toDayNumber from "@/observer/page/SessionView/RoadmapView/days/toDayNumber/index.js";
import toDayText from "@/observer/page/SessionView/RoadmapView/days/toDayText/index.js";
import findLeft from "../findLeft/index.js";

/** The day today's line stands on, as a `YYYY-MM-DD` text: the line sits in the middle of its day's slice. */
function findToday({ axis }: { axis: TimelineAxis }): string {
	return toDayText(toDayNumber(axis.first) + Math.floor(axis.todayLeft / axis.pxPerDay));
}

/**
 * The scroll offset to put on an axis. With no held centre, today in the middle. With one, that day
 * in the middle (what `findLeft` gives), except when today was in view on the axis it replaces (the
 * `previous` one, its centre being `centre`) and would be pushed out of view by keeping that centre,
 * as when another scale stretches the days: then today in the middle instead, so a viewer who could
 * see today keeps seeing it. A viewer who had scrolled away from today keeps the day they were on.
 */
export default function pickLeft({
	axis,
	previous,
	centre,
	viewWidth,
}: {
	axis: TimelineAxis;
	previous: TimelineAxis;
	centre: string | null;
	viewWidth: number;
}): number {
	const today = findToday({ axis });
	if (centre === null) return findLeft({ day: today, viewWidth, axis });
	const left = findLeft({ day: centre, viewWidth, axis });
	const shownBefore = Math.abs(toDayNumber(centre) - toDayNumber(today)) * previous.pxPerDay <= viewWidth / 2;
	const shownAfter = axis.todayLeft >= left && axis.todayLeft <= left + viewWidth;
	return shownBefore && !shownAfter ? findLeft({ day: today, viewWidth, axis }) : left;
}
