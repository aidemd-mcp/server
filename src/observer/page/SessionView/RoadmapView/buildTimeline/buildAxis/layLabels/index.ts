import type { RoadmapAxisSprint } from "@/types/index.js";
import type { TimelineLabel } from "@/observer/page/types/index.js";
import formatDay from "@/observer/page/SessionView/RoadmapView/days/formatDay/index.js";
import toDayNumber from "@/observer/page/SessionView/RoadmapView/days/toDayNumber/index.js";
import describeStatus from "@/observer/page/SessionView/RoadmapView/buildTimeline/shared/describeStatus/index.js";

/**
 * Places every dated sprint's mark under the ticks, its end day included in its width. Each takes
 * the first lane whose last mark ends before it starts, so no two overlap; a sprint that follows
 * another the next day shares its lane. Lanes come from dates alone, never from the length of a
 * name. Each mark carries the `label` that names its button (`<name>, <status word>, <start> to
 * <end>`) and the `tip` shown on hover or focus (`<name>, <start> – <end>`), dates written against
 * `today`. `lanes` is how many lanes the marks need.
 */
export default function layLabels({
	sprints,
	first,
	pxPerDay,
	today,
}: {
	sprints: readonly RoadmapAxisSprint[];
	first: string;
	pxPerDay: number;
	today: string;
}): { labels: TimelineLabel[]; lanes: number } {
	const firstDay = toDayNumber(first);
	const laneEnds: number[] = [];
	const labels = sprints.map((sprint) => {
		const left = (toDayNumber(sprint.start) - firstDay) * pxPerDay;
		const width = Math.max(1, toDayNumber(sprint.end) - toDayNumber(sprint.start) + 1) * pxPerDay;
		const free = laneEnds.findIndex((end) => end <= left);
		const lane = free === -1 ? laneEnds.length : free;
		laneEnds[lane] = left + width;
		const start = formatDay({ day: sprint.start, today });
		const end = formatDay({ day: sprint.end, today });
		const { word } = describeStatus({ kind: "sprint", status: sprint.status });
		return {
			name: sprint.name,
			label: `${sprint.name}, ${word}, ${start} to ${end}`,
			tip: `${sprint.name}, ${start} – ${end}`,
			left,
			width,
			lane,
		};
	});
	return { labels, lanes: laneEnds.length };
}
