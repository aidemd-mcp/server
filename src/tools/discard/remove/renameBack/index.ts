import { rename } from "node:fs/promises";
import { dirname } from "node:path";
import describeError from "@/util/describeError/index.js";
import retryLocked from "@/util/retryLocked/index.js";
import type { Listing, Work } from "../../types/index.js";
import describeDisturbed from "../describeDisturbed/index.js";
import isFree from "../isFree/index.js";
import isInPlace from "../isInPlace/index.js";
import isWorkIntact from "../isWorkIntact/index.js";

/** The work folder or `folder` is not what this call made. Thrown inside the try so each retry checks again. */
class WorkChanged extends Error {}

/**
 * Gives the set-aside module its own name back, and only when nothing is at that name, its
 * parent is a real folder in place, and the work folder and `folder` are still the folders this
 * call made (by identity); all are checked inside every try as the last checks before the
 * rename, so a retry looks again. It never lands on anything. Returns what could not be done as
 * readable lines naming both places: empty when the folder is back, one line otherwise, which
 * carries the disturbed sentence when the work folder was changed. Never throws.
 */
export default async function renameBack({ listing, work }: { listing: Listing; work: Work }): Promise<string[]> {
	try {
		await retryLocked({
			run: async () => {
				if (!(await isFree({ abs: listing.abs }))) throw new Error(`${listing.abs} is taken`);
				if (!(await isInPlace({ abs: dirname(listing.abs), kind: "folder" }))) {
					throw new Error(`${dirname(listing.abs)} is not a folder in place`);
				}
				if (!(await isWorkIntact({ work, folders: ["folder"] }))) throw new WorkChanged();
				await rename(work.folderAbs, listing.abs);
			},
		});
		return [];
	} catch (error) {
		const reason =
			error instanceof WorkChanged ? describeDisturbed({ work, advice: true }) : `${describeError({ error })}.`;
		return [`Could not move ${work.folderAbs} back to ${listing.abs}: ${reason} The folder is at ${work.folderAbs}.`];
	}
}
