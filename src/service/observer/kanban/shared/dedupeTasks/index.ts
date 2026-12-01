import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/**
 * Keeps one copy per slug: the first readable copy in the given order, else the first copy of any
 * kind, so a readable note is never hidden behind a broken one. The kept task sits at its own
 * position, and is marked `duplicated` when the slug had another copy; the other copies are dropped.
 * Tasks that appear once are returned untouched. Pure; never throws.
 */
export default function dedupeTasks(tasks: BoardTask[]): BoardTask[] {
	const copies = new Map<string, number>();
	const chosen = new Map<string, number>();
	tasks.forEach((task, index) => {
		copies.set(task.slug, (copies.get(task.slug) ?? 0) + 1);
		const current = chosen.get(task.slug);
		if (current === undefined || (tasks[current].state !== "readable" && task.state === "readable")) chosen.set(task.slug, index);
	});

	const kept: BoardTask[] = [];
	tasks.forEach((task, index) => {
		if (chosen.get(task.slug) !== index) return;
		kept.push(copies.get(task.slug)! > 1 ? { ...task, marks: [...(task.marks ?? []), "duplicated"] } : task);
	});
	return kept;
}
