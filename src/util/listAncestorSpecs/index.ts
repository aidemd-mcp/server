import { join, relative, dirname } from "node:path";
import readFolderSpec from "@/util/readFolderSpec/index.js";
import readSpecFile from "@/util/readFolderSpec/readSpecFile/index.js";

/** One intent spec above a target: its path, its path relative to the root (POSIX), and its text (`null` when unreadable). */
export type AncestorSpec = { path: string; relativePath: string; content: string | null };

/** Reads the project root's spec, which AIDE places at `.aide/intent.aide` and nowhere else. */
async function readRootSpec(dir: string): Promise<{ path: string; content: string | null } | null> {
	const path = join(dir, ".aide", "intent.aide");
	const read = await readSpecFile(path);
	if (read.kind === "absent") return null;
	return { path, content: read.kind === "read" ? read.content : null };
}

/**
 * Lists the intent specs of every folder from `root` down to the target's parent,
 * root first. The target's own folder is left out, and the result is empty when the
 * target is the root. The target need not exist on disk. The root's spec lives at
 * `.aide/intent.aide` only; every other level uses `readFolderSpec`. A level without
 * a spec is skipped; a spec that exists but could not be read is listed with
 * `content: null`. Returns specs only, with no rendering and no verdicts.
 */
export default async function listAncestorSpecs({ root, target }: { root: string; target: string }): Promise<AncestorSpec[]> {
	const absRoot = root.replace(/\\/g, "/");
	const absTarget = target.replace(/\\/g, "/");

	if (absTarget === absRoot) return [];

	const levels: string[] = [];
	let current = dirname(absTarget);

	while (true) {
		levels.push(current);
		if (current === absRoot) break;
		const parent = dirname(current);
		// Stop at the filesystem root when the target was not under the given root.
		if (parent === current) break;
		current = parent;
	}

	// Collected target-parent to root; callers read broadest context first.
	levels.reverse();

	const specs: AncestorSpec[] = [];

	for (const dir of levels) {
		const found = dir === absRoot ? await readRootSpec(dir) : await readFolderSpec({ folder: dir });
		if (!found) continue;
		specs.push({
			path: found.path,
			relativePath: relative(absRoot, found.path).replace(/\\/g, "/") || found.path,
			content: found.content,
		});
	}

	return specs;
}
