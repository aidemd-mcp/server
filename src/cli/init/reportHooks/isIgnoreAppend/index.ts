import path from "node:path";
import type { InitStep } from "@/types/index.js";

/**
 * True when a hooks step is the `.gitignore` append: a `would-overwrite` step whose file
 * is named `.gitignore`.
 *
 * Safe to apply without consent because, within the hooks category, the install planner's
 * only `.gitignore` overwrite is `appendLine` adding `.claude/settings.local.json` with
 * every existing byte kept, so applying it can never lose a user's line. Matches on the
 * file's basename only; the planner never produces a nested `.gitignore`.
 */
export default function isIgnoreAppend(step: InitStep): boolean {
	return step.status === "would-overwrite" && path.basename(step.filePath) === ".gitignore";
}
