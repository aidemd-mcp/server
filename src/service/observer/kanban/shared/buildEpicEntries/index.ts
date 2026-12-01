import markUnknownEpic from "@/service/observer/kanban/shared/markUnknownEpic/index.js";
import type { BoardTask, DerivedEpicStatus, EpicEntry, EpicNote } from "@/service/observer/kanban/types/index.js";

/** The folders whose tasks count as done: finished in the active sprint, or already archived. */
const DONE_FOLDERS: readonly BoardTask["column"][] = ["done", "archive"];

/** The folders that show an epic has started: work under way, finished or archived. */
const STARTED_FOLDERS: readonly BoardTask["column"][] = ["in-progress", "in-review", "done", "archive"];

/** The epic a task names, or undefined for an unreadable task or one with no epic. */
function epicOf(task: BoardTask): string | undefined {
	return task.state === "readable" ? task.epic : undefined;
}

/** The status the tasks give an epic: `done` by its note, else `in-progress` once a member is started, else `backlog`. */
function deriveStatus(note: EpicNote, members: BoardTask[]): DerivedEpicStatus {
	if (note.state === "readable" && note.status === "done") return "done";
	return members.some((task) => STARTED_FOLDERS.includes(task.column)) ? "in-progress" : "backlog";
}

/**
 * Derives each epic note's counts and status from the tasks: `total` is every task whose `epic` is
 * the note's slug, `done` those sitting in `done/` or `archive/`, and `derived` is `done` when the
 * note's own `status` is `done`, else `in-progress` when a member sits in `in-progress/`,
 * `in-review/`, `done/` or `archive/`, else `backlog` (an unreadable note by its tasks alone).
 * `epics` follow the notes' order. Readable tasks that name an epic with no note go to
 * `unknownEpic`, marked `unknown-epic`. Only each task's own `epic` decides membership. Pure; never throws.
 */
export default function buildEpicEntries({ notes, tasks }: { notes: EpicNote[]; tasks: BoardTask[] }): {
	epics: EpicEntry[];
	unknownEpic: BoardTask[];
} {
	const epics = notes.map((note): EpicEntry => {
		const members = tasks.filter((task) => epicOf(task) === note.slug);
		return {
			...note,
			total: members.length,
			done: members.filter((task) => DONE_FOLDERS.includes(task.column)).length,
			derived: deriveStatus(note, members),
		};
	});

	const known = new Set(notes.map((note) => note.slug));
	const unknownEpic = markUnknownEpic({
		tasks: tasks.filter((task) => {
			const epic = epicOf(task);
			return epic !== undefined && !known.has(epic);
		}),
		notes,
	});

	return { epics, unknownEpic };
}
