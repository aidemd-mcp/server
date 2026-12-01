import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/**
 * Adds the `duplicated` mark to every task whose slug is in `slugs`, readable or unreadable,
 * appended after the marks it already has and never added twice. Other tasks are returned
 * untouched; the input is not mutated, and the tasks come back in the kind they went in. Pure; never throws.
 */
export default function markDuplicated<T extends BoardTask>({ tasks, slugs }: { tasks: T[]; slugs: ReadonlySet<string> }): T[] {
	return tasks.map((task) => {
		if (!slugs.has(task.slug)) return task;
		if (task.marks?.includes("duplicated")) return task;
		return { ...task, marks: [...(task.marks ?? []), "duplicated"] };
	});
}
