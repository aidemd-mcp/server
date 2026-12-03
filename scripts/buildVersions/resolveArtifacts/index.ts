import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ArtifactEntry } from "@/tools/upgrade/buildVersionsMeta/enumerateArtifacts/index.js";
import type { VersionsMap } from "@/tools/upgrade/buildVersionsMeta/index.js";
import gitLogForPath from "./gitLogForPath/index.js";
import parseGitLog from "./parseGitLog/index.js";

/** An artifact the package ships whose source commit could not be found, with why. */
export interface UnresolvedArtifact {
	slug: string;
	repoPath: string;
	reason: string;
}

/**
 * Looks up the source commit of every artifact and sorts them into the ones
 * that resolved and the ones that did not, each unresolved one carrying its
 * reason (path missing on disk, no commit history, or git failing). It never
 * skips one silently and never decides what a gap means: the caller does.
 */
export default async function resolveArtifacts(
	repoRoot: string,
	artifacts: ArtifactEntry[],
): Promise<{ resolved: VersionsMap; unresolved: UnresolvedArtifact[] }> {
	const resolved: VersionsMap = {};
	const unresolved: UnresolvedArtifact[] = [];

	for (const { slug, repoPath } of artifacts) {
		try {
			const meta = parseGitLog(await gitLogForPath(repoRoot, repoPath));
			if (meta !== undefined) {
				resolved[slug] = meta;
				continue;
			}
			unresolved.push({
				slug,
				repoPath,
				reason: existsSync(join(repoRoot, repoPath))
					? "no commit history (the file is untracked or never committed)"
					: "the file does not exist at that path",
			});
		} catch (error) {
			unresolved.push({
				slug,
				repoPath,
				reason: `git log failed: ${error instanceof Error ? error.message : String(error)}`,
			});
		}
	}

	return { resolved, unresolved };
}
