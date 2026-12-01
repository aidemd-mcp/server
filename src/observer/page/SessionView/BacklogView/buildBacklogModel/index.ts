import type { AvailableBacklog, BoardTask } from "@/types/index.js";
import FOLDER_LABELS from "@/service/observer/kanban/shared/folderLabels/index.js";
import compareTasks from "@/service/observer/kanban/shared/compareTasks/index.js";
import type { BacklogGroupModel, BacklogModel, BacklogViewState } from "@/observer/page/types/index.js";
import buildPlanningTaskRow from "@/observer/page/SessionView/buildPlanningTaskRow/index.js";
import formatSprintDates from "@/observer/page/SessionView/buildBoardModel/buildToolbar/formatSprintDates/index.js";
import keepKnown from "@/observer/page/SessionView/shared/keepKnown/index.js";
import NO_EPIC from "@/observer/page/SessionView/shared/noEpic/index.js";
import describeSprint from "./describeSprint/index.js";
import matchesEpics from "./matchesEpics/index.js";

type Shown = { kept: BoardTask[]; hidden: number };

function countLine({ tasks }: { tasks: BoardTask[] }): string {
	return tasks.length === 1 ? "1 task" : `${tasks.length} tasks`;
}

/** The tasks the epic filter lets through, in the chosen sort, and how many it held back. */
function show({ tasks, chosen, sort }: { tasks: BoardTask[]; chosen: ReadonlySet<string>; sort: BacklogViewState["sort"] }): Shown {
	const kept = tasks.filter((task) => matchesEpics({ task, chosen }));
	return { kept: sort === "priority" ? [...kept].sort(compareTasks) : kept, hidden: tasks.length - kept.length };
}

/**
 * The Backlog view's model, filtered and sorted by the view's state: a group per planned or active
 * sprint in the order the read gave them (name, `Active` or `Planned`, dates as the board's toolbar
 * words them, goal), then a group per other sprint (`Closed`, `No such sprint`, `Unknown status`, or
 * an unreadable note's reason), then `Unassigned`. Each row carries its task's folder label. A group's
 * count is its real task count; the epic filter (empty means all, `""` is No epic, choices no longer
 * among the epics are dropped) only thins the rows, and `hidden` counts what it held back over every
 * group. `priority` sorts each list with `compareTasks`, `created` keeps the read's order. Sprint notes
 * the reader could not parse become one muted line each, `<name>: <reason>`.
 */
export default function buildBacklogModel({ result, view }: { result: AvailableBacklog; view: BacklogViewState }): BacklogModel {
	const chosen = new Set(keepKnown({ chosen: view.epics, options: [NO_EPIC, ...result.epicOptions.map((option) => option.slug)] }));
	const sections: { group: Omit<BacklogGroupModel, "countLine" | "rows">; tasks: BoardTask[] }[] = [
		...result.groups.map(({ sprint, tasks }) => ({
			group: {
				key: `sprint:${sprint.name}`,
				sprint: sprint.name,
				heading: sprint.name,
				badge: sprint.status === "active" ? "Active" : "Planned",
				dates: formatSprintDates({ start: sprint.start, end: sprint.end }),
				goal: sprint.goal ?? null,
			},
			tasks,
		})),
		...result.otherSprints.map(({ name, reason, tasks }) => ({
			group: {
				key: `other:${name}`,
				sprint: name,
				heading: name,
				badge: describeSprint({ reason, name, unreadableSprints: result.unreadableSprints }),
				dates: null,
				goal: null,
			},
			tasks,
		})),
		{ group: { key: "unassigned", sprint: null, heading: "Unassigned", badge: null, dates: null, goal: null }, tasks: result.unassigned },
	];
	const shown = sections.map(({ group, tasks }) => ({ group, tasks, ...show({ tasks, chosen, sort: view.sort }) }));
	const hidden = shown.reduce((sum, section) => sum + section.hidden, 0);
	const groups = shown.map(
		({ group, tasks, kept }): BacklogGroupModel => ({
			...group,
			countLine: countLine({ tasks }),
			rows: kept.map((task) => ({ row: buildPlanningTaskRow({ task }), state: FOLDER_LABELS[task.column] })),
		}),
	);
	return { groups, unreadable: result.unreadableSprints.map(({ name, reason }) => `${name}: ${reason}`), hidden, epicOptions: result.epicOptions };
}
