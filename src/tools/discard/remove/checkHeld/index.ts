import { readdir, readFile } from "node:fs/promises";
import describeError from "@/util/describeError/index.js";
import digestSubtree from "@/util/digestSubtree/index.js";
import listSubtree from "@/util/listSubtree/index.js";
import type { HeldFile, Listing, Work } from "../../types/index.js";
import describeDisturbed from "../describeDisturbed/index.js";
import isInPlace from "../isInPlace/index.js";
import isWorkIntact from "../isWorkIntact/index.js";

/** Whether two lists hold the same names, in any order. */
function sameNames(found: string[], expected: string[]): boolean {
	return JSON.stringify([...found].sort()) === JSON.stringify([...expected].sort());
}

/**
 * Checks the whole set at once, before anything is deleted: the work folder, `held`, `copies`
 * and, with `folders`, `folder` are still the folders this call made (by identity), `held` and
 * `copies` hold exactly the planned names, each held file is in place under its identity and
 * each copy under its own; the digest of the listing's entries with every file read from its held
 * place equals the listing's confirm code; each copy equals its held file; and, with
 * `folders`, the set-aside folder holds exactly the listed folders, each real, and no file.
 * A work folder that is not as it was made is a difference. Returns the first difference as a
 * sentence, or `null`. It reads and changes nothing.
 */
export default async function checkHeld({
	listing,
	work,
	held,
	folders,
}: {
	listing: Listing;
	work: Work;
	held: HeldFile[];
	folders: boolean;
}): Promise<string | null> {
	try {
		const files = listing.entries.filter((entry) => entry.kind === "file");
		const names = files.map((_entry, index) => String(index));
		const inWork = `The working folder ${work.abs}`;

		if (!(await isWorkIntact({ work, folders: folders ? ["folder", "held", "copies"] : ["held", "copies"] }))) {
			return describeDisturbed({ work, advice: false });
		}
		for (const folder of [work.heldAbs, work.copiesAbs]) {
			if (!sameNames(await readdir(folder), names)) return `${inWork} holds files that were not put there for this call.`;
		}
		if (held.length !== files.length) return `${inWork} does not hold every listed file.`;

		for (const file of held) {
			const inPlace =
				file.copyIdentity !== null &&
				(await isInPlace({ abs: file.heldAbs, kind: "file", identity: file.identity })) &&
				(await isInPlace({ abs: file.copyAbs, kind: "file", identity: file.copyIdentity }));
			if (!inPlace) return `${listing.folder}/${file.rel} is not where it was put.`;
		}

		const heldByRel = new Map(held.map((file) => [file.rel, file]));
		const entries = listing.entries.map((entry) => ({ ...entry, abs: heldByRel.get(entry.rel)?.heldAbs ?? entry.abs }));
		if ((await digestSubtree({ subject: ["discard", listing.folder], entries })) !== listing.code) {
			return `${listing.folder} holds different bytes than were listed.`;
		}
		for (const file of held) {
			if (!(await readFile(file.heldAbs)).equals(await readFile(file.copyAbs))) {
				return `${listing.folder}/${file.rel} no longer matches its copy.`;
			}
		}

		if (!folders) return null;
		const wanted = listing.entries.filter((entry) => entry.kind === "folder");
		const found = await listSubtree({ dir: work.folderAbs });
		const unlisted = found.find((entry, index) => entry.kind !== "folder" || entry.rel !== wanted[index]?.rel);
		if (unlisted !== undefined || found.length !== wanted.length) {
			return `${listing.folder}/${(unlisted ?? found[wanted.length] ?? { rel: "" }).rel} is not what was listed.`;
		}
		for (const entry of found) {
			if (!(await isInPlace({ abs: entry.abs, kind: "folder" }))) {
				return `${listing.folder}/${entry.rel} is not a folder in its place.`;
			}
		}
		return null;
	} catch (error) {
		return `${listing.folder} could not be checked: ${describeError({ error })}.`;
	}
}
