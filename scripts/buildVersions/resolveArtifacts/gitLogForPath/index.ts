import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * Queries git for the last two commits touching a repo-relative path.
 * Returns the raw stdout (empty when git knows no history for the path) and
 * rejects when git itself fails.
 */
export default async function gitLogForPath(
	repoRoot: string,
	repoPath: string,
): Promise<string> {
	const { stdout } = await execFileAsync(
		"git",
		["log", "--follow", "--format=%H %aI", "-n", "2", "--", repoPath],
		{ cwd: repoRoot },
	);
	return stdout;
}
