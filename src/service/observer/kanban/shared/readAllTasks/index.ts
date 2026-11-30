import TASK_FOLDERS from "@/service/observer/kanban/shared/taskFolders/index.js";
import dedupeTasks from "@/service/observer/kanban/shared/dedupeTasks/index.js";
import readTaskHeads from "@/service/observer/kanban/shared/readTaskHeads/index.js";
import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/**
 * Reads every task of a sprint board, whatever folder it sits in: the four columns, `backlog/` and
 * `archive/`, concatenated in lookup order, so a slug found in several folders is kept once from the
 * first and marked `duplicated`. The epics and roadmap reads count and list tasks from this one
 * answer. A missing or unlistable folder reads empty; never throws; never writes.
 */
export default async function readAllTasks({
	boardFolder,
	sessionKanban,
}: {
	boardFolder: string;
	sessionKanban: string;
}): Promise<BoardTask[]> {
	const folders = await Promise.all(
		TASK_FOLDERS.sprint.map((column) => readTaskHeads({ boardFolder, column, sessionKanban })),
	);
	return dedupeTasks(folders.flat());
}
