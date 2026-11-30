import { randomBytes } from "node:crypto";
import { mkdir, rename } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import describeError from "@/util/describeError/index.js";
import retryLocked from "@/util/retryLocked/index.js";
import type { Listing, Work } from "../../types/index.js";
import clearWork from "../clearWork/index.js";
import describeDisturbed from "../describeDisturbed/index.js";
import identify from "../identify/index.js";
import isInPlace from "../isInPlace/index.js";
import isWorkIntact from "../isWorkIntact/index.js";

type SetAside =
	| { kind: "aside"; work: Work }
	| { kind: "changed" }
	| { kind: "failed"; error: string; leftovers: string[] };

/** The module is not the folder that was listed. Thrown inside the rename's try so each retry checks again. */
class NotInPlace extends Error {}

/** The work folder is not the one this call made. Thrown inside the rename's try so each retry checks again. */
class WorkChanged extends Error {}

/** The lines for a work folder that could not be put away: the disturbed sentence, or that it could not be removed, none when it is gone. */
function describeStuck({ cleared, work }: { cleared: Awaited<ReturnType<typeof clearWork>>; work: Work }): string[] {
	if (cleared.disturbed) return [describeDisturbed({ work, advice: true })];
	return cleared.left === null
		? []
		: [`The working folder ${cleared.left} could not be removed. It holds nothing but folders made for this call.`];
}

/** Answers `changed`, or `failed` when putting the work folder away left something behind. */
function changedUnless(leftovers: string[], listing: Listing): SetAside {
	if (leftovers.length === 0) return { kind: "changed" };
	return { kind: "failed", error: `${listing.folder} changed after it was listed.`, leftovers };
}

/** Answers `failed` for a work folder that was not the one just made: nothing more is done in it. */
function changedWork(work: Work): SetAside {
	return {
		kind: "failed",
		error: describeDisturbed({ work, advice: false }),
		leftovers: [describeDisturbed({ work, advice: true })],
	};
}

/**
 * Moves the module out of its own name into a private work folder beside it. The module's
 * identity is taken first (it must be a real folder, not a link, with no link in its path);
 * the work folder `.{name}.aide-discard-{hex}` is made with a plain `mkdir`, which fails when
 * the name exists, and `held` and `copies` inside it, each one's identity taken right after it
 * was made and the work folder checked before the next is made. Then the module is renamed to
 * `folder` inside the work folder, its identity and the work folder's checked in the same run
 * as the rename. A module that is not the same afterwards (swapped for a link between the
 * check and the rename) is left where the rename put it and named: nothing is moved back
 * through anything that is not the folder this call made. Nothing made means `failed` with
 * empty leftovers; never throws.
 */
export default async function setAside({ listing }: { listing: Listing }): Promise<SetAside> {
	const identity = await identify({ abs: listing.abs, kind: "folder" });
	if (identity === null) return { kind: "changed" };

	const abs = join(dirname(listing.abs), `.${basename(listing.abs)}.aide-discard-${randomBytes(4).toString("hex")}`);
	let work: Work = {
		abs,
		folderAbs: join(abs, "folder"),
		heldAbs: join(abs, "held"),
		copiesAbs: join(abs, "copies"),
		identities: { abs: null, folder: null, held: null, copies: null },
	};

	try {
		await mkdir(abs);
	} catch (error) {
		// Nothing made: whatever is at the work folder's name is not ours, so it is never touched.
		return { kind: "failed", error: describeError({ error }), leftovers: [] };
	}
	work = { ...work, identities: { ...work.identities, abs: await identify({ abs, kind: "folder" }) } };

	for (const key of ["held", "copies"] as const) {
		if (!(await isWorkIntact({ work, folders: [] }))) return changedWork(work);
		const place = key === "held" ? work.heldAbs : work.copiesAbs;
		try {
			await mkdir(place);
		} catch (error) {
			const leftovers = describeStuck({ cleared: await clearWork({ work, held: [] }), work });
			return { kind: "failed", error: describeError({ error }), leftovers };
		}
		const made = await identify({ abs: place, kind: "folder" });
		if (made === null) return changedWork(work);
		work = { ...work, identities: { ...work.identities, [key]: made } };
	}

	try {
		await retryLocked({
			run: async () => {
				if (!(await isInPlace({ abs: listing.abs, kind: "folder", identity }))) throw new NotInPlace();
				if (!(await isWorkIntact({ work, folders: [] }))) throw new WorkChanged();
				await rename(listing.abs, work.folderAbs);
			},
		});
	} catch (error) {
		if (error instanceof WorkChanged) return changedWork(work);
		const leftovers = describeStuck({ cleared: await clearWork({ work, held: [] }), work });
		if (error instanceof NotInPlace) return changedUnless(leftovers, listing);
		return { kind: "failed", error: describeError({ error }), leftovers };
	}

	if (await isInPlace({ abs: work.folderAbs, kind: "folder", identity })) {
		return { kind: "aside", work: { ...work, identities: { ...work.identities, folder: identity } } };
	}
	return changedUnless(
		[
			`${listing.abs} was not the folder that was listed when it was set aside. It was left at ${work.folderAbs}, and nothing more was done in ${work.abs}.`,
		],
		listing,
	);
}
