import { mkdir, rename } from "node:fs/promises";
import { dirname, join } from "node:path";
import describeError from "@/util/describeError/index.js";
import retryLocked from "@/util/retryLocked/index.js";
import type { HeldFile, Identity, Listing, Work } from "../../types/index.js";
import clearWork from "../clearWork/index.js";
import describeDisturbed from "../describeDisturbed/index.js";
import identify from "../identify/index.js";
import isFree from "../isFree/index.js";
import isInPlace from "../isInPlace/index.js";
import isWorkIntact from "../isWorkIntact/index.js";
import renameBack from "../renameBack/index.js";

type Placed = "back" | "folder" | "taken" | "missing" | "disturbed";

/** One place a file can come back from: the file, the identity it must have, and the work folders it moves between. */
type Source = { path: string; identity: Identity | null; folders: ("folder" | "held" | "copies")[] };

/**
 * Recreates one missing listed folder with a plain `mkdir` under a parent that is in place, the
 * work folder (and, below `folder`, `folder`) checked just before it; a line when it cannot.
 * The set-aside folder itself, once recreated, gets its new identity in a new `Work`.
 */
async function recreateFolder({
	folder,
	work,
}: {
	folder: string;
	work: Work;
}): Promise<{ work: Work; line: string | null }> {
	if (!(await isFree({ abs: folder }))) return { work, line: null };
	const isSetAside = folder === work.folderAbs;
	if (!(await isInPlace({ abs: dirname(folder), kind: "folder" }))) {
		return {
			work,
			line: `Could not recreate ${folder}: ${dirname(folder)} is not a folder in place. The working folder is at ${work.abs}.`,
		};
	}
	if (!(await isWorkIntact({ work, folders: isSetAside ? [] : ["folder"] }))) {
		return {
			work,
			line: `Could not recreate ${folder}: the working folder was changed by something else. The working folder is at ${work.abs}.`,
		};
	}
	try {
		await mkdir(folder);
	} catch (error) {
		return {
			work,
			line: `Could not recreate ${folder}: ${describeError({ error })}. The working folder is at ${work.abs}.`,
		};
	}
	if (!isSetAside) return { work, line: null };
	const recreated = await identify({ abs: folder, kind: "folder" });
	return { work: { ...work, identities: { ...work.identities, folder: recreated } }, line: null };
}

/** Renames `source` onto `target` when the target's folder is in place, the target is free, the source is the file expected and the work folders it moves between are still the ones this call made, all checked inside every try. */
async function place({ source, target, work }: { source: Source; target: string; work: Work }): Promise<Placed> {
	const { identity } = source;
	if (identity === null) return "missing";
	return retryLocked({
		run: async () => {
			if (!(await isInPlace({ abs: dirname(target), kind: "folder" }))) return "folder";
			if (!(await isFree({ abs: target }))) return "taken";
			if (!(await isWorkIntact({ work, folders: source.folders }))) return "disturbed";
			if (!(await isInPlace({ abs: source.path, kind: "file", identity }))) return "missing";
			await rename(source.path, target);
			return "back";
		},
	});
}

/**
 * Puts one file back at its own place inside the set-aside module: the held file itself
 * when it is still the one that was held, otherwise (it was unlinked, or is no longer that
 * file) its copy. A work folder that is not as it was made leaves the file where it is, named
 * with its held and copy places. Returns whether it is back and the lines for what is not.
 */
async function restoreFile({
	file,
	listing,
	work,
}: {
	file: HeldFile;
	listing: Listing;
	work: Work;
}): Promise<{ back: boolean; lines: string[] }> {
	const target = join(work.folderAbs, file.rel);
	const belongsAt = join(listing.abs, file.rel);
	const copy: Source = { path: file.copyAbs, identity: file.copyIdentity, folders: ["folder", "copies"] };
	const sources: Source[] = file.unlinked
		? [copy]
		: [{ path: file.heldAbs, identity: file.identity, folders: ["folder", "held"] }, copy];
	const lines: string[] = [];

	for (const source of sources) {
		try {
			const outcome = await place({ source, target, work });
			if (outcome === "back") {
				if (source.path === file.copyAbs && !file.unlinked && !(await isFree({ abs: file.heldAbs }))) {
					lines.push(`Another file is at ${file.heldAbs}; it was left there.`);
				}
				return { back: true, lines };
			}
			if (outcome === "folder") {
				return { back: false, lines: [`${belongsAt} could not be put back: its folder is not in place. The file is at ${source.path}.`] };
			}
			if (outcome === "taken") {
				return { back: false, lines: [`${belongsAt} could not be put back: something else is at its place. The file is at ${source.path}.`] };
			}
			if (outcome === "disturbed") {
				return {
					back: false,
					lines: [
						`${belongsAt} could not be put back: the working folder was changed by something else. The file is at ${file.heldAbs}, and its copy at ${file.copyAbs}.`,
					],
				};
			}
		} catch (error) {
			return { back: false, lines: [`${belongsAt} could not be put back: ${describeError({ error })}. The file is at ${source.path}.`] };
		}
	}
	const strayed = !(await isFree({ abs: file.heldAbs }));
	const where = strayed
		? `What is at ${file.heldAbs} is not the file that was held and was left there; its copy is not at ${file.copyAbs}.`
		: `Neither the held file nor its copy is where it was put (${file.heldAbs}, ${file.copyAbs}).`;
	return { back: false, lines: [`${belongsAt} could not be put back. ${where}`] };
}

/**
 * Undoes a removal that stopped part way, never losing a byte: recreates the listed folders
 * that are gone (plain `mkdir`, outermost first, each parent in place), renames each held file
 * back to its own place (never rewriting it; one already unlinked comes back as its copy,
 * renamed), then renames the module back to its own name, then deletes the copies of the files
 * that are back and the work folders if they are empty. The work folder is checked before each
 * call that acts inside it (`folder`, and `held` or `copies`, by identity; a copy by its own);
 * a folder it recreates gets a new identity in a new `Work`, never by changing the old one.
 * A target that is taken, a folder that is a link or not in place, or a work folder that is not
 * as it was made leaves that file where it is, with a line naming where it belongs and where it
 * is. It goes on past a step that fails, never throws, and returns the lines for what could not
 * be put back, the disturbed sentence among them when the work folder was changed; empty means
 * everything is back under its own name.
 */
export default async function putBack({
	listing,
	work,
	held,
}: {
	listing: Listing;
	work: Work;
	held: HeldFile[];
}): Promise<string[]> {
	const leftovers: string[] = [];
	let current = work;
	const folders = [
		work.folderAbs,
		...listing.entries.filter((entry) => entry.kind === "folder").map((entry) => join(work.folderAbs, entry.rel)),
	];

	for (const folder of folders) {
		const recreated = await recreateFolder({ folder, work: current });
		current = recreated.work;
		if (recreated.line !== null) leftovers.push(recreated.line);
	}

	const back: HeldFile[] = [];
	for (const file of held) {
		const restored = await restoreFile({ file, listing, work: current });
		if (restored.back) back.push(file);
		leftovers.push(...restored.lines);
	}

	leftovers.push(...(await renameBack({ listing, work: current })));

	const cleared = await clearWork({ work: current, held: back });
	if (cleared.disturbed) {
		const disturbed = describeDisturbed({ work: current, advice: true });
		if (!leftovers.some((line) => line.includes(disturbed))) leftovers.push(disturbed);
	} else if (cleared.left !== null && leftovers.length === 0) {
		leftovers.push(
			`The working folder ${cleared.left} could not be removed. It holds only copies of what was put back, or files others put there.`,
		);
	}
	return leftovers;
}
