import type { AvailableRoadmap, RoadmapRow, RoadmapSprint, SprintStatus } from "@/types/index.js";
import type { RoadmapViewState } from "@/observer/page/types/index.js";
import keepKnown from "@/observer/page/SessionView/shared/keepKnown/index.js";
import NO_EPIC from "@/observer/page/SessionView/shared/noEpic/index.js";
import buildOptions from "../../buildOptions/index.js";

const SPRINT_STATUSES: readonly (SprintStatus | "unknown")[] = ["planned", "active", "closed", "unknown"];

/**
 * What the roadmap's filters let through. An epic goes when its derived status is off or it is not
 * among the chosen epics; a sprint row goes when its status is off or it is not among the chosen
 * sprints. While a sprint filter is on (a status off or sprints chosen) an epic left with no sprint
 * row goes too. The No epic group ignores epic statuses and goes by the epic choice's `""`. Choices
 * no longer among the options are dropped, and none left means all. Order, spans and counts are
 * passed through as the read gave them.
 */
export default function filterRows({
	result,
	view,
}: {
	result: AvailableRoadmap;
	view: RoadmapViewState;
}): { rows: RoadmapRow[]; noEpic: RoadmapSprint[] } {
	const options = buildOptions({ result });
	const epics = new Set(
		keepKnown({ chosen: view.epics, options: [...options.epics.map((epic) => epic.slug), ...(options.hasNoEpic ? [NO_EPIC] : [])] }),
	);
	const sprints = new Set(keepKnown({ chosen: view.sprints, options: options.sprints }));
	const sprintFilterOn = sprints.size > 0 || SPRINT_STATUSES.some((status) => !view.sprintStatuses.includes(status));
	const keepSprint = (sprint: RoadmapSprint): boolean =>
		view.sprintStatuses.includes(sprint.status) && (sprints.size === 0 || sprints.has(sprint.name));
	const rows = result.rows
		.filter((row) => view.epicStatuses.includes(row.epic.derived) && (epics.size === 0 || epics.has(row.epic.slug)))
		.map((row) => ({ ...row, sprints: row.sprints.filter(keepSprint) }))
		.filter((row) => !sprintFilterOn || row.sprints.length > 0);
	const noEpic = epics.size === 0 || epics.has(NO_EPIC) ? result.noEpic.filter(keepSprint) : [];
	return { rows, noEpic };
}
