import findCopies from "@/service/observer/kanban/shared/findCopies/index.js";
import TASK_FOLDERS from "@/service/observer/kanban/shared/taskFolders/index.js";
import { SEGMENT_PATTERN } from "@/service/observer/kanban/shared/locateBoard/index.js";
import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/**
 * Finds the slugs a task names in `blocked-by` then `related` that have no note in any task folder:
 * each distinct slug once, in that order, looked up with `findCopies` over `TASK_FOLDERS` (one `lstat`
 * per slug and folder, no note opened). A slug that is not one safe file-name segment, or contains
 * `..`, is missing and never looked up. An unreadable task names nothing. Never throws; never writes.
 */
export default async function findMissingRefs({
	boardFolder,
	task,
}: {
	boardFolder: string;
	task: BoardTask;
}): Promise<string[]> {
	if (task.state !== "readable") return [];

	const named = [...new Set([...(task.blockedBy ?? []), ...(task.related ?? [])])];
	const safe = named.filter((slug) => SEGMENT_PATTERN.test(slug) && !slug.includes(".."));
	const present = await findCopies({ boardFolder, slugs: safe, folders: TASK_FOLDERS });

	return named.filter((slug) => !present.has(slug));
}
