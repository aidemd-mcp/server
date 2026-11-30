import describeError from "@/util/describeError/index.js";
import type { HeldFile, Listing } from "../types/index.js";
import checkHeld from "./checkHeld/index.js";
import clearWork from "./clearWork/index.js";
import holdFiles from "./holdFiles/index.js";
import putBack from "./putBack/index.js";
import recheck from "./recheck/index.js";
import removeFolders from "./removeFolders/index.js";
import setAside from "./setAside/index.js";
import unlinkHeld from "./unlinkHeld/index.js";

type RemoveResult =
	| { kind: "removed"; workLeft: string | null }
	| { kind: "changed" }
	| { kind: "failed"; error: string; leftovers: string[] };

/**
 * Removes exactly what a listing named, all or nothing, and never throws. In this order:
 * the module is renamed into a private work folder beside it (so nothing can be added under
 * its own name) and re-read, any difference from the confirm code putting it back as
 * `changed`; each listed file is then renamed (the very file, not a copy of it) into the work
 * folder's `held` folder, with a copy of its bytes beside; the whole set is checked; the
 * listed folders are removed with a plain `rmdir`, deepest first, while every spec still
 * exists, so an unlisted entry stops it there; the set is checked again; and only then is
 * each held file checked and unlinked. Everything is put back by renaming the held files
 * (an unlinked one from its copy) home, and a difference after the set-aside is `changed`
 * only when everything is back, otherwise `failed` naming what is where. When every file is
 * gone the work folder is removed; one that cannot be is `workLeft`, not a failure.
 *
 * The work folder is checked before every call that acts inside it: the work folder, `folder`,
 * `held` and `copies` must still be the folders this call made (by identity), as the last
 * checks of the same run as the rename, copy write, `mkdir`, unlink or `rmdir`. A folder that
 * is not stops that step, which does nothing more inside the work folder and deletes nothing,
 * so the removal is put back as far as the folders allow and the report names the work folder;
 * after a finished removal that is `workLeft`.
 *
 * Windows that remain, accepted, each a few calls wide at most, since no portable call closes
 * them: Node can neither delete a file only if its bytes are unchanged, nor rename only onto a free name, nor
 * act relative to an open folder.
 *  - A write or an approval flip to a held file between its last read and its unlink, or
 *    through a handle still open then, is lost with the file and the result is `removed`.
 *  - A work subfolder, or a folder in the set-aside module, swapped for a link after its own
 *    check and before the call it guards (the later checks of the same run and the call
 *    itself): that call acts through the link. An unlink or `rmdir` can
 *    take one same-named entry there, a copy write can add one, a rename can bring one in or
 *    replace one. The next check stops everything and reports it, unless the call was the
 *    last unlink of the removal; nothing is put back through the link.
 *  - On a file system that reuses a deleted file's identity (ext4), a listed spec deleted and
 *    recreated with exactly the listed bytes passes as the listed file and is removed with it.
 *    Different bytes are caught by the checks above.
 *  - A file planted between the check that a name is free and the rename that takes it is
 *    replaced: hold, put back, rename back.
 */
export default async function remove({ listing }: { listing: Listing }): Promise<RemoveResult> {
	try {
		const aside = await setAside({ listing });
		if (aside.kind !== "aside") return aside;
		const { work } = aside;
		const held: HeldFile[] = [];

		/** Puts everything back and says why: a difference with nothing left over is `changed`. */
		async function undo(reason: { difference: string } | { error: unknown }): Promise<RemoveResult> {
			const leftovers = await putBack({ listing, work, held });
			if ("difference" in reason) {
				if (leftovers.length === 0) return { kind: "changed" };
				return { kind: "failed", error: reason.difference, leftovers };
			}
			return { kind: "failed", error: describeError({ error: reason.error }), leftovers };
		}

		try {
			const before =
				(await recheck({ listing, work })) ??
				(await holdFiles({ listing, work, held })) ??
				(await checkHeld({ listing, work, held, folders: true }));
			if (before !== null) return await undo({ difference: before });

			await removeFolders({ listing, work });

			const after = (await checkHeld({ listing, work, held, folders: false })) ?? (await unlinkHeld({ held, work }));
			if (after !== null) return await undo({ difference: after });
		} catch (error) {
			return await undo({ error });
		}

		const cleared = await clearWork({ work, held });
		return { kind: "removed", workLeft: cleared.left };
	} catch (error) {
		return { kind: "failed", error: describeError({ error }), leftovers: [`The removal stopped unexpectedly: ${describeError({ error })}.`] };
	}
}
