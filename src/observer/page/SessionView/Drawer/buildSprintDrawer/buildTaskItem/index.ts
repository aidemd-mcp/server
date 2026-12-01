import FOLDER_LABELS from "@/service/observer/kanban/shared/folderLabels/index.js";
import type { SprintTask } from "@/types/index.js";
import type { PlanningItem } from "@/observer/page/types/index.js";
import buildPlanningTaskRow from "@/observer/page/SessionView/buildPlanningTaskRow/index.js";

/**
 * One task of a sprint's details as a row: the folder label as its state, the reader's marks as
 * chips, then `Blocked by <slug>` for each blocker still `open` and `Blocked by <slug> (missing)` for
 * each that names no task. A task already in `done` or `archive` shows no blocker. The epic is
 * dropped, since the task sits under its epic's heading, unless the task sits under `No epic` while
 * its note names an epic (`keepEpic`): that epic has no note, so its slug is all there is to show.
 */
export default function buildTaskItem({ entry, keepEpic = false }: { entry: SprintTask; keepEpic?: boolean }): PlanningItem {
	const { task, blockers } = entry;
	const row = buildPlanningTaskRow({ task });
	const finished = task.column === "done" || task.column === "archive";
	const blocked = finished
		? []
		: blockers.filter((blocker) => blocker.state !== "done").map((blocker) => (blocker.state === "missing" ? `Blocked by ${blocker.slug} (missing)` : `Blocked by ${blocker.slug}`));
	return { row: { ...row, epic: keepEpic ? row.epic : null, chips: [...row.chips, ...blocked] }, state: FOLDER_LABELS[task.column] };
}
