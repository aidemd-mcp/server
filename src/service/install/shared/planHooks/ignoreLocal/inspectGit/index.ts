import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { GitPathStatus } from "@/types/index.js";

const execFileAsync = promisify(execFile);

const GIT_TIMEOUT_MS = 5000;

/**
 * Asks git whether one path is tracked. `path` is relative to `projectRoot` and
 * forward-slashed. `git ls-files` also tells whether the project is in a git
 * work tree: it fails with exit 128 outside one.
 *
 * Deliberate exception to "services throw", like `checkGlobalPackage`: every
 * failure (not a git work tree, git missing, a timeout) resolves `null`, because
 * no git means there is nothing to cover. Never throws.
 */
export default async function inspectGit(input: { projectRoot: string; path: string }): Promise<GitPathStatus | null> {
	const { projectRoot, path } = input;
	try {
		const { stdout } = await execFileAsync("git", ["ls-files", "--", path], { cwd: projectRoot, timeout: GIT_TIMEOUT_MS });
		return { tracked: stdout.trim() !== "" };
	} catch {
		return null;
	}
}
