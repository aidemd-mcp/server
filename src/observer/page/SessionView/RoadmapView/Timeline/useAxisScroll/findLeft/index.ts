import type { TimelineAxis } from "@/observer/page/types/index.js";
import toDayNumber from "@/observer/page/SessionView/RoadmapView/days/toDayNumber/index.js";

/**
 * The scroll offset that puts the middle of `day` in the middle of what the box shows of the axis
 * (`viewWidth` px, right of the fixed columns), held between 0 and the furthest the axis scrolls. The
 * inverse of `findCentre` for any day the offset does not have to be held for.
 */
export default function findLeft({ day, viewWidth, axis }: { day: string; viewWidth: number; axis: TimelineAxis }): number {
	const middle = (toDayNumber(day) - toDayNumber(axis.first) + 0.5) * axis.pxPerDay;
	return Math.min(Math.max(0, axis.width - viewWidth), Math.max(0, middle - viewWidth / 2));
}
