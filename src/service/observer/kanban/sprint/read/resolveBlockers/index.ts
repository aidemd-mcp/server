import type { BoardTask, SprintBlocker } from "@/service/observer/kanban/types/index.js";

/** The folders whose tasks count as finished. */
const DONE_FOLDERS: readonly BoardTask["column"][] = ["done", "archive"];

/**
 * Resolves each distinct `blockedBy` slug of a task, in the order the task names them: `done` when
 * the task with that slug sits in `done/` or `archive/`, `open` in any other folder (an unreadable
 * note included), `missing` when no task has the slug. An unreadable task names none. Pure; never throws.
 */
export default function resolveBlockers({
	task,
	bySlug,
}: {
	task: BoardTask;
	bySlug: ReadonlyMap<string, BoardTask>;
}): SprintBlocker[] {
	if (task.state !== "readable" || task.blockedBy === undefined) return [];

	return [...new Set(task.blockedBy)].map((slug): SprintBlocker => {
		const blocker = bySlug.get(slug);
		if (blocker === undefined) return { slug, state: "missing" };
		return { slug, state: DONE_FOLDERS.includes(blocker.column) ? "done" : "open" };
	});
}
