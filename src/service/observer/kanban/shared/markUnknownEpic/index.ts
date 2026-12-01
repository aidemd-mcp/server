import type { BoardTask, EpicNote } from "@/service/observer/kanban/types/index.js";

/**
 * Appends `unknown-epic` to every readable task whose `epic` names no epic note; an unreadable note
 * is still a note, so its tasks are not marked. Tasks with no epic and unreadable tasks pass
 * through untouched, a mark is never added twice and the input is not mutated. Pure; never throws.
 */
export default function markUnknownEpic({ tasks, notes }: { tasks: BoardTask[]; notes: EpicNote[] }): BoardTask[] {
	const known = new Set(notes.map((note) => note.slug));
	return tasks.map((task) => {
		if (task.state !== "readable" || task.epic === undefined || known.has(task.epic)) return task;
		if (task.marks?.includes("unknown-epic")) return task;
		return { ...task, marks: [...(task.marks ?? []), "unknown-epic"] };
	});
}
