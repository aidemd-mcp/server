import type { AvailableBacklog, BoardTask } from "@/types/index.js";
import type { BacklogGroupModel, BacklogModel } from "@/observer/page/types/index.js";
import buildPlanningTaskRow from "@/observer/page/SessionView/buildPlanningTaskRow/index.js";
import formatSprintDates from "@/observer/page/SessionView/buildBoardModel/buildToolbar/formatSprintDates/index.js";

function countLine({ tasks }: { tasks: BoardTask[] }): string {
	return tasks.length === 1 ? "1 task" : `${tasks.length} tasks`;
}

/**
 * The Backlog view's model: a group per planned or active sprint in the order the read gave them
 * (name, `Active` or `Planned`, dates as the board's toolbar words them, goal, task count), then
 * `Tagged for an unknown sprint` when it holds tasks, then `Unassigned`, each task a row. Sprint
 * notes the reader could not parse become one muted line each, `<name>: <reason>`.
 */
export default function buildBacklogModel({ result }: { result: AvailableBacklog }): BacklogModel {
	const groups: BacklogGroupModel[] = result.groups.map(({ sprint, tasks }) => ({
		sprint: sprint.name,
		heading: sprint.name,
		badge: sprint.status === "active" ? "Active" : "Planned",
		dates: formatSprintDates({ start: sprint.start, end: sprint.end }),
		goal: sprint.goal ?? null,
		countLine: countLine({ tasks }),
		rows: tasks.map((task) => buildPlanningTaskRow({ task })),
	}));
	if (result.unknownSprint.length > 0) {
		groups.push({
			sprint: null,
			heading: "Tagged for an unknown sprint",
			badge: null,
			dates: null,
			goal: null,
			countLine: countLine({ tasks: result.unknownSprint }),
			rows: result.unknownSprint.map((task) => buildPlanningTaskRow({ task })),
		});
	}
	groups.push({
		sprint: null,
		heading: "Unassigned",
		badge: null,
		dates: null,
		goal: null,
		countLine: countLine({ tasks: result.unassigned }),
		rows: result.unassigned.map((task) => buildPlanningTaskRow({ task })),
	});
	return { groups, unreadable: result.unreadableSprints.map(({ name, reason }) => `${name}: ${reason}`) };
}
