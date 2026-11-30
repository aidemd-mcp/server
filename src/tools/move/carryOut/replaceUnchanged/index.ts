import { readFile, rename } from "node:fs/promises";
import retryLocked from "@/util/retryLocked/index.js";

/**
 * Renames `fileAbs` over `targetAbs` only when the target still holds exactly `expected`, so an
 * edit made by someone else in the meantime is never overwritten. The read and the rename are one
 * unit inside `retryLocked`: every retry after a lock reads and compares again. An absent or
 * different target is `differs` with what was found (`null` when absent) and nothing is written.
 * Any other error is thrown. What remains is the gap between the read and the rename, two
 * consecutive calls on one file: no portable rename replaces a file only if its content is unchanged.
 */
export default async function replaceUnchanged({
	fileAbs,
	targetAbs,
	expected,
}: {
	fileAbs: string;
	targetAbs: string;
	expected: Buffer;
}): Promise<{ kind: "replaced" } | { kind: "differs"; found: Buffer | null }> {
	return retryLocked({
		run: async () => {
			const found = await readFile(targetAbs).catch((error: NodeJS.ErrnoException) => {
				if (error.code === "ENOENT") return null;
				throw error;
			});
			if (found === null || !found.equals(expected)) return { kind: "differs" as const, found };
			await rename(fileAbs, targetAbs);
			return { kind: "replaced" as const };
		},
	});
}
