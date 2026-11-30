import { readFile, unlink } from "node:fs/promises";
import retryLocked from "@/util/retryLocked/index.js";
import type { HeldFile, Work } from "../../types/index.js";
import describeDisturbed from "../describeDisturbed/index.js";
import isInPlace from "../isInPlace/index.js";
import isWorkIntact from "../isWorkIntact/index.js";

/**
 * Deletes the held files in order. Each is checked inside the same run as its `unlink`, so
 * every retry checks again: it must be in place under its identity, its bytes, read now,
 * must equal the listed ones, and, as the last check before the `unlink`, the work folder and
 * `held` must still be the folders this call made. The first difference stops it with a
 * sentence naming the file or the work folder; a file is marked `unlinked` once it is gone.
 * Returns `null` when every held file is gone.
 */
export default async function unlinkHeld({ held, work }: { held: HeldFile[]; work: Work }): Promise<string | null> {
	for (const file of held) {
		const difference = await retryLocked({
			run: async () => {
				if (!(await isInPlace({ abs: file.heldAbs, kind: "file", identity: file.identity }))) {
					return `${file.rel} is not the file that was listed.`;
				}
				if (!(await readFile(file.heldAbs)).equals(file.bytes)) return `${file.rel} changed after it was listed.`;
				if (!(await isWorkIntact({ work, folders: ["held"] }))) return describeDisturbed({ work, advice: false });
				await unlink(file.heldAbs);
				return null;
			},
		});
		if (difference !== null) return difference;
		file.unlinked = true;
	}
	return null;
}
