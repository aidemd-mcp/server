import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { RetiredRecord } from "@/types/index.js";

/**
 * Path to the retired.json record baked into the published package.
 *
 * In dist this module lives at dist/tools/upgrade/buildVersionsMeta/readRetiredRecord/index.js.
 * Walking up 4 directories reaches dist/, where retired.json sits beside versions.json.
 */
const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
const RETIRED_PATH = join(MODULE_DIR, "..", "..", "..", "..", "retired.json");

/**
 * Read the retired-file record shipped with this package: every released
 * fingerprint of each file AIDE once installed and has retired, keyed by repo
 * path. aide_upgrade matches a host file against it to tell an unedited old
 * file from one the user changed. If the file is missing (e.g. running from
 * source before a build), warns to stderr and returns an empty record: with no
 * record nothing counts as a released version, so nothing is removable.
 */
export default function readRetiredRecord(): RetiredRecord {
	try {
		const raw = readFileSync(RETIRED_PATH, "utf-8");
		return JSON.parse(raw) as RetiredRecord;
	} catch {
		console.warn(
			"[aide] retired.json not found — run `npm run build` to generate it.",
		);
		return {};
	}
}
