import type { VersionMeta } from "@/tools/upgrade/buildVersionsMeta/index.js";

/**
 * Parses `gitLogForPath` stdout into a VersionMeta entry. Returns undefined
 * when the output is empty, meaning git knows no commit for the path.
 */
export default function parseGitLog(stdout: string): VersionMeta | undefined {
	const lines = stdout.trim().split("\n").filter(Boolean);
	if (lines.length === 0) return undefined;

	const [latestSha, latestDate] = lines[0].split(" ", 2);
	const meta: VersionMeta = {
		publishedAt: latestDate,
		sourceCommit: latestSha.slice(0, 7),
	};

	if (lines.length > 1) {
		const [priorSha] = lines[1].split(" ", 2);
		meta.previousCommit = priorSha.slice(0, 7);
	}

	return meta;
}
