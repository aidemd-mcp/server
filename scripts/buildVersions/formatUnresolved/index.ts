import type { UnresolvedArtifact } from "../resolveArtifacts/index.js";

/**
 * Renders the artifacts that resolved no source commit as a stderr message:
 * a count line, then one line per artifact naming its slug, repo path and
 * reason, so a failing build says exactly what to fix.
 */
export default function formatUnresolved(
	unresolved: UnresolvedArtifact[],
): string {
	const lines = unresolved.map(
		({ slug, repoPath, reason }) => `  - ${slug} (${repoPath}): ${reason}`,
	);
	return [
		`build-versions: ${unresolved.length} artifact(s) resolved no source commit:`,
		...lines,
	].join("\n");
}
