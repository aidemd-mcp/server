import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/**
 * Adds the `duplicated` mark to every task whose slug is in `slugs`, readable or unreadable,
 * appended after the marks it already has and never added twice. Other tasks are returned
 * untouched; the input is not mutated. Pure; never throws.
 */
export default function markDuplicated({ tasks, slugs }: { tasks: BoardTask[]; slugs: ReadonlySet<string> }): BoardTask[] {
	return tasks.map((task) => {
		if (!slugs.has(task.slug)) return task;
		if (task.marks?.includes("duplicated")) return task;
		return { ...task, marks: [...(task.marks ?? []), "duplicated"] };
	});
}
