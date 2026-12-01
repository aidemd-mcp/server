import { readFile } from "node:fs/promises";
import namesSlug from "@/service/observer/kanban/shared/namesSlug/index.js";
import parseTaskNote from "@/service/observer/kanban/shared/parseTaskNote/index.js";
import type { BoardTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** One copy of a slug as `findTaskCopies` returns it. */
type Copy = { column: TaskFolderId; path: string; inside: boolean };

/** The copy that is opened: its folder, its text and its parsed task; or why it cannot be. */
type PickedCopy =
	| { state: "found"; column: TaskFolderId; markdown: string; task: BoardTask }
	| { state: "refused"; detail: string };

/** Reads and parses one copy; one outside the board is refused unread, one that cannot be read is refused with the reason. */
async function openCopy({ slug, copy, sessionKanban }: { slug: string; copy: Copy; sessionKanban: string }): Promise<PickedCopy> {
	if (!copy.inside) return { state: "refused", detail: "note resolves outside the board" };

	let markdown: string;
	try {
		markdown = await readFile(copy.path, "utf-8");
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code ?? "unknown error";
		return { state: "refused", detail: `cannot be read: ${code}` };
	}

	const task = parseTaskNote({
		slug,
		column: copy.column,
		markdown,
		inSession: namesSlug({ text: sessionKanban, slug }),
	});
	return { state: "found", column: copy.column, markdown, task };
}

/**
 * Chooses the copy of a slug to open, the way `dedupeTasks` chooses the copy a view shows: the first
 * copy, in the given order, that lies inside the board, can be read and parses as a readable task.
 * With none, the first copy of all, answered on its own: found with an unreadable task, or refused
 * when it lies outside the board or cannot be read. Later copies are opened only until one is readable.
 * Never throws; never writes.
 */
export default async function pickCopy({
	slug,
	copies,
	sessionKanban,
}: {
	slug: string;
	copies: Copy[];
	sessionKanban: string;
}): Promise<PickedCopy> {
	let first: PickedCopy | null = null;

	for (const copy of copies) {
		const opened = await openCopy({ slug, copy, sessionKanban });
		if (opened.state === "found" && opened.task.state === "readable") return opened;
		first ??= opened;
	}

	return first ?? { state: "refused", detail: `${slug} has no copy to open` };
}
