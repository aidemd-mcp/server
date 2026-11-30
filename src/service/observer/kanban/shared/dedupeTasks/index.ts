import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/**
 * Keeps the first task per slug in the given order, so the caller's folder order decides which copy
 * wins. A kept task that had later copies is marked `duplicated`; the later copies are dropped.
 * Tasks that appear once are returned untouched. Pure; never throws.
 */
export default function dedupeTasks(tasks: BoardTask[]): BoardTask[] {
	const copies = new Map<string, number>();
	for (const task of tasks) copies.set(task.slug, (copies.get(task.slug) ?? 0) + 1);

	const seen = new Set<string>();
	const kept: BoardTask[] = [];
	for (const task of tasks) {
		if (seen.has(task.slug)) continue;
		seen.add(task.slug);
		kept.push(copies.get(task.slug)! > 1 ? { ...task, marks: [...(task.marks ?? []), "duplicated"] } : task);
	}
	return kept;
}
