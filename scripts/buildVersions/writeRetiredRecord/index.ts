import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import collectRetiredRecord from "@/tools/upgrade/buildVersionsMeta/collectRetiredRecord/index.js";

/**
 * Writes the retired-file record `aide_upgrade` reads at runtime
 * (`readRetiredRecord`) to `<repoRoot>/dist/retired.json` and returns the
 * number of retired files in it. A package without the record must not ship,
 * so failures are left to the caller: a rejection from the collector
 * propagates and nothing is written.
 */
export default async function writeRetiredRecord(
	repoRoot: string,
): Promise<number> {
	const record = await collectRetiredRecord(repoRoot);

	const outDir = join(repoRoot, "dist");
	mkdirSync(outDir, { recursive: true });
	writeFileSync(
		join(outDir, "retired.json"),
		JSON.stringify(record, null, 2) + "\n",
		"utf-8",
	);

	return Object.keys(record).length;
}
