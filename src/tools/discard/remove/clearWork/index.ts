import { rmdir, unlink } from "node:fs/promises";
import retryLocked from "@/util/retryLocked/index.js";
import type { HeldFile, Identity, Work } from "../../types/index.js";
import isFree from "../isFree/index.js";
import isInPlace from "../isInPlace/index.js";
import isWorkIntact from "../isWorkIntact/index.js";

type Verdict = "go" | "gone" | "disturbed";

type Entry = { abs: string; kind: "file" | "folder"; identity: Identity | null };

/** Whether the error only says the thing was already gone. */
function isGone(error: unknown): boolean {
	return (error as NodeJS.ErrnoException).code === "ENOENT";
}

/**
 * Whether one entry of the work folder may be acted on: `gone` when it, its folder or the
 * work folder is not there (nothing to do), `disturbed` when the work folder, `copies` (with
 * `inCopies`) or the entry itself is there but is not what this call made, otherwise `go`.
 * An entry with no known identity is never acted on; no `entry` means the work folder itself.
 */
async function judge({ work, inCopies, entry }: { work: Work; inCopies: boolean; entry?: Entry }): Promise<Verdict> {
	if (await isFree({ abs: work.abs })) return "gone";
	if (!(await isWorkIntact({ work, folders: [] }))) return "disturbed";
	if (inCopies) {
		if (await isFree({ abs: work.copiesAbs })) return "gone";
		if (!(await isWorkIntact({ work, folders: ["copies"] }))) return "disturbed";
	}
	if (entry === undefined) return "go";
	if (await isFree({ abs: entry.abs })) return "gone";
	if (entry.identity === null) return "disturbed";
	return (await isInPlace({ abs: entry.abs, kind: entry.kind, identity: entry.identity })) ? "go" : "disturbed";
}

/**
 * Takes the work folder away once it holds nothing that matters: unlinks the copies of the
 * given files, then removes `copies`, `held` and the work folder with plain `rmdir`, never
 * recursively. Before each call, inside the same run, the work folder and the folder it acts
 * in are checked by identity, and so is the entry itself (a copy, or the folder being
 * removed); a copy or folder that is already gone is fine, but anything that is not what this
 * call made ends it at once with `disturbed`, and nothing more is done in the work folder. A
 * folder that is not empty stays. Returns the work folder's path in `left` when anything could
 * not go, `null` when it is all gone. Never throws.
 */
export default async function clearWork({
	work,
	held,
}: {
	work: Work;
	held: HeldFile[];
}): Promise<{ left: string | null; disturbed: boolean }> {
	let stuck = false;
	for (const file of held) {
		try {
			const verdict = await retryLocked({
				run: async () => {
					const checked = await judge({
						work,
						inCopies: true,
						entry: { abs: file.copyAbs, kind: "file", identity: file.copyIdentity },
					});
					if (checked === "go") await unlink(file.copyAbs);
					return checked;
				},
			});
			if (verdict === "disturbed") return { left: work.abs, disturbed: true };
		} catch (error) {
			if (!isGone(error)) stuck = true;
		}
	}
	const folders: { abs: string; entry?: Entry }[] = [
		{ abs: work.copiesAbs, entry: { abs: work.copiesAbs, kind: "folder", identity: work.identities.copies } },
		{ abs: work.heldAbs, entry: { abs: work.heldAbs, kind: "folder", identity: work.identities.held } },
		{ abs: work.abs },
	];
	for (const folder of folders) {
		try {
			const verdict = await retryLocked({
				run: async () => {
					const checked = await judge({ work, inCopies: false, entry: folder.entry });
					if (checked === "go") await rmdir(folder.abs);
					return checked;
				},
			});
			if (verdict === "disturbed") return { left: work.abs, disturbed: true };
		} catch (error) {
			if (!isGone(error)) stuck = true;
		}
	}
	return { left: stuck ? work.abs : null, disturbed: false };
}
