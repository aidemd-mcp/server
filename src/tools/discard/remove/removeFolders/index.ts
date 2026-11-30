import { rmdir } from "node:fs/promises";
import { join } from "node:path";
import retryLocked from "@/util/retryLocked/index.js";
import type { Listing, Work } from "../../types/index.js";
import describeDisturbed from "../describeDisturbed/index.js";
import isInPlace from "../isInPlace/index.js";
import isWorkIntact from "../isWorkIntact/index.js";

/**
 * Removes the listed folders from the set-aside module, deepest first, then the set-aside
 * folder, each with a plain `rmdir` that takes no option: it is never recursive, so an entry
 * that was not listed makes it fail while every spec still exists. A folder must be a real
 * folder in place when its `rmdir` runs, and the work folder and `folder` must still be the
 * folders this call made, all checked inside every try as the last checks before the `rmdir`.
 * Throws, naming the folder or the work folder, on the first one that cannot go.
 */
export default async function removeFolders({ listing, work }: { listing: Listing; work: Work }): Promise<void> {
	const listed = listing.entries.filter((entry) => entry.kind === "folder").reverse();
	for (const abs of [...listed.map((entry) => join(work.folderAbs, entry.rel)), work.folderAbs]) {
		await retryLocked({
			run: async () => {
				if (!(await isInPlace({ abs, kind: "folder" }))) throw new Error(`${abs} is not a folder in its place`);
				if (!(await isWorkIntact({ work, folders: ["folder"] }))) {
					throw new Error(describeDisturbed({ work, advice: false }));
				}
				await rmdir(abs);
			},
		});
	}
}
