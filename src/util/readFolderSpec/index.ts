import { join } from "node:path";
import readSpecFile from "@/util/readFolderSpec/readSpecFile/index.js";

/** A folder's own intent spec: where it lives, and its text (`null` when it exists but could not be read). */
export type FolderSpec = { path: string; content: string | null };

/** The names an intent spec can take inside a folder, in the order they are tried. */
const SPEC_NAMES = [".aide", "intent.aide"] as const;

/**
 * Reads the intent spec that lives directly in `folder`. Tries `.aide`, then
 * `intent.aide`; the first readable one wins. A name that is absent or is itself a
 * folder is not a spec. When no name is readable but one exists and failed for
 * another reason, that spec is returned with `content: null` so a caller can tell
 * "no spec" from "a spec I could not read". Returns `null` when the folder has none.
 */
export default async function readFolderSpec({ folder }: { folder: string }): Promise<FolderSpec | null> {
	let unreadable: FolderSpec | null = null;

	for (const name of SPEC_NAMES) {
		const path = join(folder, name);
		const read = await readSpecFile(path);
		if (read.kind === "read") return { path, content: read.content };
		if (read.kind === "failed") unreadable ??= { path, content: null };
	}

	return unreadable;
}
