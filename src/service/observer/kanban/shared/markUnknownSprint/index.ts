import type { BoardTask, SprintNote } from "@/service/observer/kanban/types/index.js";

/**
 * Appends `unknown-sprint` to every readable task whose `sprint` names no sprint note; an unreadable
 * note is still a note, so its tasks are not marked. Tasks with no sprint and unreadable tasks pass
 * through untouched, a mark is never added twice and the input is not mutated. Pure; never throws.
 */
export default function markUnknownSprint({ tasks, sprints }: { tasks: BoardTask[]; sprints: SprintNote[] }): BoardTask[] {
	const known = new Set(sprints.map((sprint) => sprint.name));
	return tasks.map((task) => {
		if (task.state !== "readable" || task.sprint === undefined || known.has(task.sprint)) return task;
		if (task.marks?.includes("unknown-sprint")) return task;
		return { ...task, marks: [...(task.marks ?? []), "unknown-sprint"] };
	});
}
