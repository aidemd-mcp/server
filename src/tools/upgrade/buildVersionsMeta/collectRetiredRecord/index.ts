import type { RetiredRecord } from "@/types/index.js";
import RETIRED_FILES from "../retiredFiles/index.js";
import fingerprintRetiredFile from "../fingerprintRetiredFile/index.js";
import listReleaseTags from "./listReleaseTags/index.js";
import readTaggedBlobs from "./readTaggedBlobs/index.js";

/**
 * Build the retired-file record: for every entry in the retired-files registry,
 * the sorted, de-duplicated fingerprints of every released version of that file,
 * read from the `v*` release tags of the repo at `repoRoot`. Build-time only,
 * like `enumerateArtifacts` — nothing reads it at runtime; the build script
 * writes the result to `dist/retired.json`.
 *
 * Fails closed: no release tags, or an entry found in no tag, throws, so a
 * partial record never ships.
 */
export default async function collectRetiredRecord(repoRoot: string): Promise<RetiredRecord> {
	const tags = await listReleaseTags(repoRoot);
	if (tags.length === 0) {
		throw new Error(
			"build-versions: no release tags found — the retired-file record needs them (fetch the tags)",
		);
	}

	const texts = await readTaggedBlobs(
		repoRoot,
		tags,
		RETIRED_FILES.map((entry) => entry.repoPath),
	);

	const record: RetiredRecord = {};
	for (const entry of RETIRED_FILES) {
		const fingerprints = [...new Set((texts.get(entry.repoPath) ?? []).map(fingerprintRetiredFile))].sort();
		if (fingerprints.length === 0) {
			throw new Error(`build-versions: retired file ${entry.repoPath} is in no release tag`);
		}
		record[entry.repoPath] = fingerprints;
	}
	return record;
}
