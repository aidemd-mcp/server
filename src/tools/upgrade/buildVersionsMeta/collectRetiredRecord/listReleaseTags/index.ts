import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * List every release tag (`v*`) in the repo at `repoRoot`, one per line of
 * `git tag --list "v*"`. Returns an empty array when there are none; deciding
 * what that means is the caller's job. A failure to run git propagates unchanged.
 */
export default async function listReleaseTags(repoRoot: string): Promise<string[]> {
	const { stdout } = await execFileAsync("git", ["tag", "--list", "v*"], { cwd: repoRoot });
	return stdout
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => line.length > 0);
}
