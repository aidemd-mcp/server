import describeError from "@/util/describeError/index.js";
import digestSubtree from "@/util/digestSubtree/index.js";
import listSubtree from "@/util/listSubtree/index.js";
import type { Listing, Work } from "../../types/index.js";

/**
 * Reads the set-aside module again and compares it with the listing: the same entries of the
 * same kinds, and a digest of every byte equal to the listing's confirm code. Returns the
 * first difference as a sentence naming the project path, or `null` when it is exactly what
 * was listed. It reads and changes nothing; a file it cannot read is a difference.
 */
export default async function recheck({ listing, work }: { listing: Listing; work: Work }): Promise<string | null> {
	try {
		const current = await listSubtree({ dir: work.folderAbs });
		const listed = listing.entries.map((entry) => `${entry.kind}:${entry.rel}`);
		const found = current.map((entry) => `${entry.kind}:${entry.rel}`);
		const at = listed.findIndex((entry, index) => entry !== found[index]);
		if (at !== -1 || found.length !== listed.length) {
			const differing = at === -1 ? current[listed.length] : (current[at] ?? listing.entries[at]);
			return `${listing.folder}/${differing?.rel ?? ""} is not what was listed.`;
		}
		const code = await digestSubtree({ subject: ["discard", listing.folder], entries: current });
		return code === listing.code ? null : `${listing.folder} holds different bytes than were listed.`;
	} catch (error) {
		return `${listing.folder} could not be read again: ${describeError({ error })}.`;
	}
}
