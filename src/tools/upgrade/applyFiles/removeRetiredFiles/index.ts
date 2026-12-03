import { rmdir, unlink } from "node:fs/promises";
import { dirname } from "node:path";
import type { UpgradeFileResult } from "@/types/index.js";

/**
 * Apply mode for the `retired` category of aide_upgrade: delete the old command
 * files AIDE once installed and nothing else.
 *
 * Per file, sequentially, in input order:
 * - `"retired"` (bytes match a released version): the file at `filePath` is
 *   unlinked (an already-absent file counts as gone) and the result is returned
 *   with status `"removed"`
 * - `"edited"` (the user changed it): returned unchanged, kept and named
 * - any other status: returned unchanged
 *
 * After every unlink, each distinct parent folder of a removed file is removed
 * only when it is empty (non-recursive). Every registry path sits in an `aide/`
 * folder under the framework's command folder, so the candidate is always that
 * `aide/` folder, never the command folder itself. A folder that is not empty
 * or already gone is left alone; any other error propagates.
 *
 * It touches no path it was not given except those emptied parent folders.
 */
export default async function removeRetiredFiles(
	files: UpgradeFileResult[],
): Promise<UpgradeFileResult[]> {
	const results: UpgradeFileResult[] = [];
	const removedParents = new Set<string>();

	for (const file of files) {
		if (file.status !== "retired") {
			results.push(file);
			continue;
		}
		await unlinkIfPresent(file.filePath);
		removedParents.add(dirname(file.filePath));
		results.push({ ...file, status: "removed" });
	}

	for (const folder of removedParents) {
		await rmdirIfEmpty(folder);
	}

	return results;
}

async function unlinkIfPresent(filePath: string): Promise<void> {
	try {
		await unlink(filePath);
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === "ENOENT") return;
		throw err;
	}
}

async function rmdirIfEmpty(folder: string): Promise<void> {
	try {
		await rmdir(folder);
	} catch (err) {
		const code = (err as NodeJS.ErrnoException).code;
		if (code === "ENOTEMPTY" || code === "ENOENT") return;
		throw err;
	}
}
