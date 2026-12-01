import { join } from "node:path";
import { stat } from "node:fs/promises";
import TASK_FOLDERS from "@/service/observer/kanban/shared/taskFolders/index.js";
import isInsideFolder from "@/service/observer/kanban/shared/isInsideFolder/index.js";
import resolveTaskFolder from "@/service/observer/kanban/shared/resolveTaskFolder/index.js";
import { SEGMENT_PATTERN } from "@/service/observer/kanban/shared/locateBoard/index.js";
import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** One note of a slug: the folder it sits in, its path, and whether its real path lies inside the board. */
type TaskCopy = { column: TaskFolderId; path: string; inside: boolean };

/** Every copy of a slug found, or why none is returned. */
type FoundTaskCopies =
	| { state: "found"; copies: TaskCopy[] }
	| { state: "not-found" }
	| { state: "refused"; detail: string };

/** True when the path exists and is a file; any fs error counts as no. */
async function isFile(path: string): Promise<boolean> {
	try {
		return (await stat(path)).isFile();
	} catch {
		return false;
	}
}

/**
 * Finds every note for a slug inside this project's project folder, one per task folder that holds it,
 * in `TASK_FOLDERS` order, each with whether its real path lies inside the board. The slug must be one
 * safe file-name segment, so a `../` slug is refused without any lookup. No copy is `not-found`.
 * A copy outside the board is returned, not refused here: `pickCopy` decides which copy is opened. Never throws.
 */
export default async function findTaskCopies({
	boardFolder,
	slug,
}: {
	boardFolder: string;
	slug: string;
}): Promise<FoundTaskCopies> {
	if (!SEGMENT_PATTERN.test(slug) || slug.includes("..")) {
		return { state: "refused", detail: `${slug} is not a single task name` };
	}

	const held = await Promise.all(
		TASK_FOLDERS.map(async (column) => {
			const path = join(resolveTaskFolder({ boardFolder, folder: column }), `${slug}.md`);
			if (!(await isFile(path))) return null;
			return { column, path, inside: await isInsideFolder({ folder: boardFolder, path }) };
		}),
	);

	const copies = held.filter((copy): copy is TaskCopy => copy !== null);
	if (copies.length === 0) return { state: "not-found" };
	return { state: "found", copies };
}
