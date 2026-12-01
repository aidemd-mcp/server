import type { TimelineAxis } from "@/observer/page/types/index.js";
import toDayNumber from "@/observer/page/SessionView/RoadmapView/days/toDayNumber/index.js";
import toDayText from "@/observer/page/SessionView/RoadmapView/days/toDayText/index.js";

/**
 * The day in the middle of what the scroll box shows of the axis. `left` is the box's scroll offset and
 * `viewWidth` the width right of the fixed columns, both in px; the shown part of the axis runs from
 * `left` to `left + viewWidth`. A middle outside the axis gives its first or last day.
 */
export default function findCentre({ left, viewWidth, axis }: { left: number; viewWidth: number; axis: TimelineAxis }): string {
	const days = Math.round(axis.width / axis.pxPerDay);
	const offset = Math.floor((left + viewWidth / 2) / axis.pxPerDay);
	return toDayText(toDayNumber(axis.first) + Math.min(days - 1, Math.max(0, offset)));
}
