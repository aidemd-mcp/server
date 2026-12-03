import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { FrameworkConfig, UpgradeFileResult } from "@/types/index.js";
import fingerprintRetiredFile from "../buildVersionsMeta/fingerprintRetiredFile/index.js";
import readRetiredRecord from "../buildVersionsMeta/readRetiredRecord/index.js";
import RETIRED_FILES from "../buildVersionsMeta/retiredFiles/index.js";

/**
 * Detect the retired files still on a host, for the `retired` category of
 * aide_upgrade.
 *
 * Read-only. For each registry entry it reads only the one path the entry names
 * (never a directory listing, so a user's own files in the same folder are
 * never touched) and compares the file's fingerprint with every released
 * version of it in the shipped record:
 * - `"retired"` when the fingerprint is in the record: an unedited copy AIDE
 *   once installed, safe to remove
 * - `"edited"` when it is not: the user changed it, so it is kept
 *
 * A file that is absent yields no result. Results follow registry order and
 * never carry `canonicalContent`. Non-ENOENT read errors are re-thrown.
 */
export default async function checkRetiredFiles({
	projectRoot,
	config,
}: {
	projectRoot: string;
	config: FrameworkConfig;
}): Promise<UpgradeFileResult[]> {
	const record = readRetiredRecord();
	const results: UpgradeFileResult[] = [];

	for (const entry of RETIRED_FILES) {
		const hostDir = config[entry.hostDir];
		const filePath = join(projectRoot, hostDir, entry.hostPath);

		let text: string;
		try {
			text = await readFile(filePath, "utf-8");
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code === "ENOENT") continue;
			throw err;
		}

		const released = record[entry.repoPath] ?? [];
		results.push({
			name: `${hostDir}/${entry.hostPath}`,
			filePath,
			status: released.includes(fingerprintRetiredFile(text)) ? "retired" : "edited",
			category: "retired",
		});
	}

	return results;
}
