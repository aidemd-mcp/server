import { join } from "node:path";
import { readFile, readdir } from "node:fs/promises";
import isInsideFolder from "@/service/observer/kanban/shared/isInsideFolder/index.js";
import namesSlug from "@/service/observer/kanban/shared/namesSlug/index.js";
import resolveTaskFolder from "@/service/observer/kanban/shared/resolveTaskFolder/index.js";
import parseTaskHead from "@/service/observer/kanban/shared/parseTaskHead/index.js";
import mapBounded from "@/service/observer/kanban/shared/mapBounded/index.js";
import compareTasks from "@/service/observer/kanban/shared/compareTasks/index.js";
import type { BoardTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** The extension every task note carries. */
const NOTE_EXTENSION = ".md";

/** How many notes of a folder are open at once; unbounded, a large archive runs the process out of file handles. */
const READS_IN_FLIGHT = 32;

/** Reads one note into a task; a note outside the board or unreadable is unreadable, never dropped. */
async function readNote({
	boardFolder,
	column,
	slug,
	sessionKanban,
	inside,
}: {
	boardFolder: string;
	column: TaskFolderId;
	slug: string;
	sessionKanban: string;
	inside: boolean;
}): Promise<BoardTask> {
	const inSession = namesSlug({ text: sessionKanban, slug });
	if (!inside) return { state: "unreadable", slug, column, reason: "note resolves outside the board", inSession };

	let markdown: string;
	try {
		markdown = await readFile(join(resolveTaskFolder({ boardFolder, folder: column }), `${slug}${NOTE_EXTENSION}`), "utf-8");
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code ?? "unknown";
		return { state: "unreadable", slug, column, reason: `cannot be read: ${code}`, inSession };
	}
	return parseTaskHead({ slug, column, markdown, inSession });
}

/**
 * The planning views' folder reader: the same tasks as `readColumn`, in the same order, for a lower
 * price per note. A plain file cannot resolve outside the folder it is listed in, so one containment
 * check of the folder covers every plain file; a symlink is the only way out and is checked on its
 * own. Notes go through `parseTaskHead`, which skips the YAML parser for flat frontmatter. A missing or
 * unlistable folder is `[]`; sub-folders and non-`.md` files are ignored. Read-only; never throws.
 */
export default async function readTaskHeads({
	boardFolder,
	column,
	sessionKanban,
}: {
	boardFolder: string;
	column: TaskFolderId;
	sessionKanban: string;
}): Promise<BoardTask[]> {
	const folder = resolveTaskFolder({ boardFolder, folder: column });
	let entries;
	try {
		entries = await readdir(folder, { withFileTypes: true });
	} catch {
		return [];
	}

	const notes = entries.filter((entry) => (entry.isFile() || entry.isSymbolicLink()) && entry.name.endsWith(NOTE_EXTENSION));
	if (notes.length === 0) return [];

	const folderInside = await isInsideFolder({ folder: boardFolder, path: folder });
	const tasks = await mapBounded({
		items: notes,
		limit: READS_IN_FLIGHT,
		map: async (entry) => {
			const slug = entry.name.slice(0, -NOTE_EXTENSION.length);
			const inside = entry.isSymbolicLink()
				? await isInsideFolder({ folder: boardFolder, path: join(folder, entry.name) })
				: folderInside;
			return readNote({ boardFolder, column, slug, sessionKanban, inside });
		},
	});
	return tasks.sort(compareTasks);
}
