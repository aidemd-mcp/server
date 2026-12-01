import type { BoardSprint, BoardTask, ReadableTask } from "@/service/observer/kanban/types/index.js";

/** The sprint names whose tasks the board holds: the active one, every active one of a conflict, none otherwise. */
function activeNames(sprint: BoardSprint): string[] {
	if (sprint.state === "active") return [sprint.sprint.name];
	if (sprint.state === "conflict") return sprint.active.map((summary) => summary.name);
	return [];
}

/**
 * Keeps the readable tasks whose own `sprint` is an active sprint's name, in the given order:
 * with a conflict any active sprint's name counts, with no active sprint none is kept. Tasks with no
 * `sprint`, tasks of another sprint and unreadable tasks are left out. Pure; never throws.
 */
export default function keepActiveSprint({ tasks, sprint }: { tasks: BoardTask[]; sprint: BoardSprint }): ReadableTask[] {
	const names = activeNames(sprint);
	return tasks.filter((task): task is ReadableTask => task.state === "readable" && task.sprint !== undefined && names.includes(task.sprint));
}
