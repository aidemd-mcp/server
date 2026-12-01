import { join } from "node:path";
import { lstat } from "node:fs/promises";
import resolveTaskFolder from "@/service/observer/kanban/shared/resolveTaskFolder/index.js";
import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** The extension every task note carries. */
const NOTE_EXTENSION = ".md";

/** True when `<folder>/<slug>.md` is a file or a symbolic link, the entries `readColumn` lists; any fs error is "no copy". */
async function hasNote({ boardFolder, folder, slug }: { boardFolder: string; folder: TaskFolderId; slug: string }): Promise<boolean> {
	try {
		const info = await lstat(join(resolveTaskFolder({ boardFolder, folder }), `${slug}${NOTE_EXTENSION}`));
		return info.isFile() || info.isSymbolicLink();
	} catch {
		return false;
	}
}

/**
 * Finds which of the given slugs also have a note in any of the given task folders, by one `lstat`
 * per slug and folder. Opens no note and lists no folder, so its cost follows the slugs asked about,
 * never the size of the folders searched. A sub-folder named like a note does not count; a missing
 * folder or any fs error means no copy. Never throws; never writes.
 */
export default async function findCopies({
	boardFolder,
	slugs,
	folders,
}: {
	boardFolder: string;
	slugs: string[];
	folders: readonly TaskFolderId[];
}): Promise<Set<string>> {
	const found = await Promise.all(
		slugs.map(async (slug) => {
			const hits = await Promise.all(folders.map((folder) => hasNote({ boardFolder, folder, slug })));
			return hits.includes(true) ? slug : null;
		}),
	);
	return new Set(found.filter((slug): slug is string => slug !== null));
}
