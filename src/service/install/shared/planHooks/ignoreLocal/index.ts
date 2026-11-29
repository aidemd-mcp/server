import { join } from "node:path";
import type { LocalIgnorePlan } from "@/types/index.js";
import readOptional from "../shared/readOptional/index.js";
import appendLine from "./appendLine/index.js";
import inspectGit from "./inspectGit/index.js";
import isCovered from "./isCovered/index.js";

const LOCAL_SETTINGS_PATH = ".claude/settings.local.json";

/**
 * Plans the `.gitignore` edit that keeps `.claude/settings.local.json` out of
 * git. `null` when the project is not in a git work tree (nothing to cover);
 * `edit: null` when the project's root `.gitignore` already covers the file;
 * otherwise the whole new `.gitignore`, created or appended to. The decision
 * reads only that root file, never global excludes, `.git/info/exclude` or
 * nested `.gitignore` files, because only the project's own file travels with
 * a clone. A negation after a covering line counts as not covered, and the line
 * is appended at the end so it wins. The line has no leading slash: a pattern
 * with an inner slash is already anchored to the .gitignore's folder. `tracked`
 * is reported so the caller can tell the user, never fixed here. Reads only;
 * never writes.
 */
export default async function ignoreLocal(input: { projectRoot: string }): Promise<LocalIgnorePlan | null> {
	const { projectRoot } = input;
	const status = await inspectGit({ projectRoot, path: LOCAL_SETTINGS_PATH });
	if (status === null) return null;

	const text = await readOptional(join(projectRoot, ".gitignore"));
	if (isCovered({ text })) return { tracked: status.tracked, edit: null };

	return {
		tracked: status.tracked,
		edit: {
			change: text === null ? "create" : "update",
			content: appendLine({ text, line: LOCAL_SETTINGS_PATH }),
		},
	};
}
