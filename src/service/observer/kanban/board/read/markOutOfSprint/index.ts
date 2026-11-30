import type { BoardSprint, BoardTask } from "@/service/observer/kanban/types/index.js";

/** The sprint names a column task may be tagged with and still belong on the board. */
function activeNames(sprint: BoardSprint): string[] {
	if (sprint.state === "active") return [sprint.sprint.name];
	if (sprint.state === "conflict") return sprint.active.map((summary) => summary.name);
	return [];
}

/**
 * Marks `out-of-sprint` every readable column task whose `sprint` is not the active sprint's name:
 * with a conflict any active sprint's name counts, with no active sprint every task is out of it.
 * A task with no `sprint` is out of it too. Unreadable tasks keep their shape. Pure; never throws.
 */
export default function markOutOfSprint({ tasks, sprint }: { tasks: BoardTask[]; sprint: BoardSprint }): BoardTask[] {
	const names = activeNames(sprint);
	return tasks.map((task) => {
		if (task.state !== "readable") return task;
		if (task.sprint !== undefined && names.includes(task.sprint)) return task;
		return { ...task, marks: [...(task.marks ?? []), "out-of-sprint"] };
	});
}
