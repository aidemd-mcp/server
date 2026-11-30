import type { BoardTask, EpicEntry, EpicNote } from "@/service/observer/kanban/types/index.js";

/** The folders whose tasks count as done: finished in the active sprint, or already archived. */
const DONE_FOLDERS: readonly BoardTask["column"][] = ["done", "archive"];

/** The epic a task names, or undefined for an unreadable task or one with no epic. */
function epicOf(task: BoardTask): string | undefined {
	return task.state === "readable" ? task.epic : undefined;
}

/**
 * Derives each epic note's counts from the tasks: `total` is every task whose `epic` is the note's
 * slug, `done` those sitting in `done/` or `archive/`. Epics listed in `order` (the roadmap's epic
 * order) come first in that order, then the rest by slug; a slug in `order` with no note is skipped.
 * Readable tasks that name an epic with no note go to `unknownEpic`, marked `unknown-epic`. Only each
 * task's own `epic` decides membership. Pure; never throws.
 */
export default function buildEpicEntries({
	notes,
	tasks,
	order,
}: {
	notes: EpicNote[];
	tasks: BoardTask[];
	order: string[];
}): { epics: EpicEntry[]; unknownEpic: BoardTask[] } {
	const entries = notes.map((note): EpicEntry => {
		const members = tasks.filter((task) => epicOf(task) === note.slug);
		return { ...note, total: members.length, done: members.filter((task) => DONE_FOLDERS.includes(task.column)).length };
	});

	const ranked = order.flatMap((slug) => entries.filter((entry) => entry.slug === slug).slice(0, 1));
	const rest = entries.filter((entry) => !order.includes(entry.slug)).sort((left, right) => left.slug.localeCompare(right.slug));

	const known = new Set(notes.map((note) => note.slug));
	const unknownEpic = tasks
		.filter((task) => {
			const epic = epicOf(task);
			return epic !== undefined && !known.has(epic);
		})
		.map((task): BoardTask => ({ ...task, marks: [...(task.marks ?? []), "unknown-epic"] }));

	return { epics: [...new Set([...ranked, ...rest])], unknownEpic };
}
