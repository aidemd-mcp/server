import locateBoard from "@/service/observer/kanban/shared/locateBoard/index.js";
import readSessionKanban from "@/service/observer/kanban/shared/readSessionKanban/index.js";
import findTaskCopies from "@/service/observer/kanban/task/read/findTaskCopies/index.js";
import pickCopy from "@/service/observer/kanban/task/read/pickCopy/index.js";
import findMissingRefs from "@/service/observer/kanban/task/read/findMissingRefs/index.js";
import type { ReportedLocation, TaskReadResult } from "@/service/observer/kanban/types/index.js";

/**
 * Reads one task's full note from this project's folder in the kanban folder: locates the board from the project's
 * brain config and the reported kanban tag (or the user's kanban folder override), finds every copy
 * of the slug confined to that board, opens the copy every view shows (the first readable one in
 * folder order, else the first), and returns its text exactly as stored with the parsed task and the
 * slugs it names that have no note. Unavailable, not-found and refused are results, not throws. Never writes.
 */
export default async function read({
	reported,
	kanbanOverride,
	projectRoot,
	slug,
}: {
	reported: ReportedLocation | null;
	kanbanOverride?: string;
	projectRoot: string;
	slug: string;
}): Promise<TaskReadResult> {
	// 1. Locate the board from the project's brain config and the user's override; a board that cannot be found is the answer as is.
	const board = await locateBoard({ projectRoot, reported, kanbanOverride });
	if (board.state === "unavailable") return board;

	// 2. Find every copy of the slug inside the board, in task-folder lookup order.
	const found = await findTaskCopies({ boardFolder: board.boardFolder, slug });
	if (found.state === "not-found") return { state: "not-found", slug };
	if (found.state === "refused") return { state: "refused", slug, detail: found.detail };

	// 3. Open the copy the views show, marking the task when the session record names it.
	const sessionKanban = await readSessionKanban({ projectRoot });
	const picked = await pickCopy({ slug, copies: found.copies, sessionKanban });
	if (picked.state === "refused") return { state: "refused", slug, detail: picked.detail };

	// 4. Name the references of the task that no note answers.
	const missingRefs = await findMissingRefs({ boardFolder: board.boardFolder, task: picked.task });

	return { state: "found", slug, column: picked.column, markdown: picked.markdown, task: picked.task, missingRefs };
}
