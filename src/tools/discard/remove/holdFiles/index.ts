import { lstat, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import retryLocked from "@/util/retryLocked/index.js";
import type { HeldFile, Listing, Work } from "../../types/index.js";
import describeDisturbed from "../describeDisturbed/index.js";
import identify from "../identify/index.js";
import isFree from "../isFree/index.js";
import isInPlace from "../isInPlace/index.js";
import isWorkIntact from "../isWorkIntact/index.js";

/**
 * Takes every listed file out of the set-aside module, one at a time, by renaming the very
 * file into `held/{index}`, so an edit, an open handle, its attributes and its times go with
 * it. Before the move its folder and the file itself must be in place under the identity
 * just taken, the held name must be free, and `folder` and `held` must still be the folders
 * this call made, all checked inside each try as the last checks before the rename; after it
 * the held file must be the same file and its folder still in place. Then `copies` is checked
 * again, the file's bytes are written to `copies/{index}` with `wx`, and the copy's identity
 * is taken only if it is in place with `copies` intact. Each file is added to `held` the
 * moment it has moved. A work folder that is not as it was made, or a file that is not the one
 * listed, stops it with a sentence and nothing more is done in the work folder. Returns the
 * first difference as a sentence, or `null`; a system error is thrown.
 */
export default async function holdFiles({
	listing,
	work,
	held,
}: {
	listing: Listing;
	work: Work;
	held: HeldFile[];
}): Promise<string | null> {
	const files = listing.entries.filter((entry) => entry.kind === "file");
	const disturbed = describeDisturbed({ work, advice: false });

	for (const [index, entry] of files.entries()) {
		const place = join(work.folderAbs, entry.rel);
		const folder = dirname(place);
		const differs = `${listing.folder}/${entry.rel} is not the file that was listed.`;

		if (!(await isInPlace({ abs: folder, kind: "folder" })) || !(await isInPlace({ abs: place, kind: "file" }))) {
			return differs;
		}
		const stats = await lstat(place, { bigint: true });
		const identity = { dev: stats.dev, ino: stats.ino };
		const bytes = await readFile(place);
		const file: HeldFile = {
			rel: entry.rel,
			heldAbs: join(work.heldAbs, String(index)),
			copyAbs: join(work.copiesAbs, String(index)),
			identity,
			copyIdentity: null,
			bytes,
			unlinked: false,
		};

		const moved = await retryLocked({
			run: async () => {
				const ready =
					(await isInPlace({ abs: folder, kind: "folder" })) &&
					(await isInPlace({ abs: place, kind: "file", identity })) &&
					(await isFree({ abs: file.heldAbs }));
				if (!ready) return "differs";
				if (!(await isWorkIntact({ work, folders: ["folder", "held"] }))) return "disturbed";
				await rename(place, file.heldAbs);
				held.push(file);
				return "moved";
			},
		});
		if (moved === "differs") return differs;
		if (moved === "disturbed") return disturbed;

		if (!(await isInPlace({ abs: file.heldAbs, kind: "file", identity }))) {
			if (await isFree({ abs: file.heldAbs })) return differs;
			return `A file that was not listed is at ${file.heldAbs}. It was at ${place} when the removal took it, so check whether it belongs elsewhere.`;
		}
		if (!(await isInPlace({ abs: folder, kind: "folder" }))) return differs;

		if (!(await isWorkIntact({ work, folders: ["copies"] }))) return disturbed;
		await writeFile(file.copyAbs, bytes, { flag: "wx" });
		file.copyIdentity = (await isWorkIntact({ work, folders: ["copies"] }))
			? await identify({ abs: file.copyAbs, kind: "file" })
			: null;
		if (file.copyIdentity === null) return disturbed;
	}
	return null;
}
