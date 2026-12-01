import type { AvailableRoadmap } from "@/types/index.js";
import type { RoadmapViewState, TimelineModel } from "@/observer/page/types/index.js";
import buildAxis from "./buildAxis/index.js";
import buildOptions from "./buildOptions/index.js";
import buildRows from "./buildRows/index.js";

/**
 * The Roadmap view's model: the axis over every dated sprint (whatever the filters hide), the
 * rows the filters leave, how many they hold back, what the menus offer, and `nothing` when the read
 * has no row, no No epic sprint and no dated sprint. It holds no task, slug or blocker.
 */
export default function buildTimeline({
	result,
	view,
	today,
}: {
	result: AvailableRoadmap;
	view: RoadmapViewState;
	today: string;
}): TimelineModel {
	const axis = buildAxis({ sprints: result.sprints, today, scale: view.scale });
	return {
		axis,
		...buildRows({ result, view, axis, today }),
		nothing: result.rows.length === 0 && result.noEpic.length === 0 && result.sprints.length === 0,
		options: buildOptions({ result }),
	};
}
