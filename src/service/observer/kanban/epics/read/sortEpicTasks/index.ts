import compareTasks from "@/service/observer/kanban/shared/compareTasks/index.js";
import resolveSpan from "@/service/observer/kanban/shared/resolveSpan/index.js";
import type { BoardTask, SprintNote } from "@/service/observer/kanban/types/index.js";

/**
 * Orders one epic's tasks by the start of the dated sprint each names, earliest first, then by
 * `compareTasks`; a task in no dated sprint (none named, an undated or missing note) comes last,
 * in `compareTasks` order. Returns a new array. Pure; never throws.
 */
export default function sortEpicTasks({ tasks, sprints }: { tasks: BoardTask[]; sprints: SprintNote[] }): BoardTask[] {
	const starts = new Map<string, string>();
	for (const note of sprints) {
		const span = resolveSpan(note);
		if (span !== null) starts.set(note.name, span.start);
	}
	const startOf = (task: BoardTask): string | undefined =>
		task.state === "readable" && task.sprint !== undefined ? starts.get(task.sprint) : undefined;

	return [...tasks].sort((left, right) => {
		const leftStart = startOf(left);
		const rightStart = startOf(right);
		if (leftStart !== undefined && rightStart !== undefined && leftStart !== rightStart) return leftStart < rightStart ? -1 : 1;
		if (leftStart !== undefined && rightStart === undefined) return -1;
		if (leftStart === undefined && rightStart !== undefined) return 1;
		return compareTasks(left, right);
	});
}
