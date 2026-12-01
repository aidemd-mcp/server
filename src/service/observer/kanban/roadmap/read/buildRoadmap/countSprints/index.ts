import compareSprints from "@/service/observer/kanban/shared/compareSprints/index.js";
import resolveSpan from "@/service/observer/kanban/shared/resolveSpan/index.js";
import type { BoardTask, RoadmapSprint, SprintNote } from "@/service/observer/kanban/types/index.js";

/** The folders whose tasks count as done: finished in the active sprint, or already archived. */
const DONE_FOLDERS: readonly BoardTask["column"][] = ["done", "archive"];

/** The roadmap entry for a sprint note holding `total` of the given tasks, `done` of them finished. */
function describeSprint({ note, total, done }: { note: SprintNote; total: number; done: number }): RoadmapSprint {
	if (note.state === "unreadable") {
		return { name: note.name, status: "unknown", span: null, total, done, unreadable: note.reason };
	}
	return { name: note.name, status: note.status, span: resolveSpan(note), total, done };
}

/**
 * Counts one group's tasks per sprint, for one epic's tasks or the no-epic group's. A sprint note
 * gets an entry only when at least one readable task of the group names it; `total` and `done`
 * (folder `done` or `archive`) count that group's tasks alone. An unreadable note keeps its entry
 * with status `unknown`, no span and its reason. A task naming a sprint with no note adds nothing.
 * Entries follow `compareSprints` order. Pure; never throws; does not mutate its input.
 */
export default function countSprints({ tasks, sprints }: { tasks: BoardTask[]; sprints: SprintNote[] }): RoadmapSprint[] {
	const named = new Map<string, { total: number; done: number }>();
	for (const task of tasks) {
		if (task.state !== "readable" || task.sprint === undefined) continue;
		const count = named.get(task.sprint) ?? { total: 0, done: 0 };
		count.total += 1;
		if (DONE_FOLDERS.includes(task.column)) count.done += 1;
		named.set(task.sprint, count);
	}

	return sprints
		.filter((note) => named.has(note.name))
		.map((note) => describeSprint({ note, ...named.get(note.name)! }))
		.sort(compareSprints);
}
