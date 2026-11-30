import { lstat, rename, rmdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import describeError from "@/util/describeError/index.js";
import retryLocked from "@/util/retryLocked/index.js";
import type { MovePlan, StagedEdit } from "../../types/index.js";
import replaceUnchanged from "../replaceUnchanged/index.js";

/**
 * Runs one undo step, answering the line to report when it fails. A missing path is tolerated only
 * with `tolerateMissing`, which is for removing things, never for putting something back; `special`
 * gives a line of its own to the listed error codes.
 */
async function attempt({
	run,
	describe,
	tolerateMissing = false,
	special,
}: {
	run: () => Promise<unknown>;
	describe: string;
	tolerateMissing?: boolean;
	special?: { codes: string[]; line: string };
}): Promise<string | null> {
	try {
		await run();
		return null;
	} catch (error) {
		const code = (error as NodeJS.ErrnoException | null)?.code;
		if (tolerateMissing && code === "ENOENT") return null;
		if (special !== undefined && code !== undefined && special.codes.includes(code)) return special.line;
		return `${describe}: ${describeError({ error })}`;
	}
}

/** What stands at `abs` as a few words, or `null` when nothing does. Any other lookup error propagates. */
async function describeInTheWay({ abs }: { abs: string }): Promise<string | null> {
	const entry = await lstat(abs).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT") return null;
		throw error;
	});
	if (entry === null) return null;
	if (entry.isSymbolicLink()) return "a link";
	return entry.isDirectory() ? "a folder" : "a file";
}

/** A spec that was changed after the move corrected it: where it is, and the file holding its bytes from before the move. */
type ChangedSpec = { rel: string; backAbs: string };

/**
 * Puts the project back as it was, newest step first. Every swapped spec gets its original bytes
 * back, but only while it still holds the bytes the move wrote (`replaceUnchanged`): the original
 * bytes are written to a `.back` file first, and a spec that already holds them loses the `.back`
 * file with nothing to report; a spec that holds anything else, or is gone, is left as it is, its
 * `.back` file is kept, and a line names the spec where it ended up (under `from` when the folder
 * went back, else under `to`) and that file. A `.back` file is named only when it was written. Then
 * the folder is renamed to its own name, but only while nothing stands at its old place, checked
 * before every attempt: a file or folder found there is left alone, and a line names both places and
 * what is in the way. That check holds up to itself, not up to the rename: a file created at the
 * old place between the check and the rename, one call, is replaced and not reported, because no
 * portable rename refuses a taken name. Created folders are removed if still empty, then the staged
 * files and the staging folder (which stays, without a line of its own, while a `.back` file is kept
 * in it). It deletes nothing it did not create (an entry that appeared goes back with the folder),
 * goes on past a step that fails, and tolerates a missing path only when removing something, never
 * when putting something back. A created folder it leaves because it is no longer empty is reported.
 * Returns what could not be put back as readable lines, empty only when the project is as it was,
 * apart from entries others added inside the module folder and edits others made to specs the move
 * had not touched. Never throws.
 */
export default async function rollBack({
	plan,
	staging,
	moved,
	swapped,
	createdFolders,
}: {
	plan: MovePlan;
	staging: { folder: string; staged: StagedEdit[] } | null;
	moved: boolean;
	swapped: StagedEdit[];
	createdFolders: string[];
}): Promise<string[]> {
	const leftovers: string[] = [];
	const note = (line: string | null): void => {
		if (line !== null) leftovers.push(line);
	};
	const changed: ChangedSpec[] = [];
	let keptBack = false;

	for (const edit of [...swapped].reverse()) {
		const target = join(plan.toAbs, edit.rel);
		const backAbs = `${edit.stagedAbs}.back`;
		const written = await attempt({
			run: () => writeFile(backAbs, edit.original),
			describe: `Could not put the original bytes of ${target} back`,
		});
		if (written !== null) {
			note(written);
			continue;
		}
		let result: Awaited<ReturnType<typeof replaceUnchanged>>;
		try {
			result = await replaceUnchanged({ fileAbs: backAbs, targetAbs: target, expected: edit.next });
		} catch (error) {
			keptBack = true;
			note(`Could not put the original bytes of ${target} back (they are kept in ${backAbs}): ${describeError({ error })}`);
			continue;
		}
		if (result.kind === "replaced") continue;
		if (result.found !== null && result.found.equals(edit.original)) {
			note(
				await attempt({
					run: () => retryLocked({ run: () => unlink(backAbs) }),
					describe: `Could not remove the file ${backAbs}`,
					tolerateMissing: true,
				}),
			);
			continue;
		}
		keptBack = true;
		changed.push({ rel: edit.rel, backAbs });
	}

	let folderBack = true;
	if (moved) {
		const inTheWay: { what: string | null } = { what: null };
		const failed = await attempt({
			run: () =>
				retryLocked({
					run: async () => {
						inTheWay.what = plan.caseOnly ? null : await describeInTheWay({ abs: plan.fromAbs });
						if (inTheWay.what === null) await rename(plan.toAbs, plan.fromAbs);
					},
				}),
			describe: `Could not rename ${plan.toAbs} back to ${plan.fromAbs}. The folder is at ${plan.toAbs}`,
		});
		note(failed);
		folderBack = failed === null && inTheWay.what === null;
		if (inTheWay.what !== null) {
			note(`${plan.toAbs} was not renamed back to ${plan.fromAbs}, because ${inTheWay.what} stands there. The folder is at ${plan.toAbs}.`);
		}
	}

	const placeAbs = folderBack ? plan.fromAbs : plan.toAbs;
	for (const spec of changed) {
		note(
			`${join(placeAbs, spec.rel)} was changed after the move corrected it, so it was left as it is. Its bytes from before the move are in ${spec.backAbs}.`,
		);
	}

	for (const folder of [...createdFolders].reverse()) {
		note(
			await attempt({
				run: () => retryLocked({ run: () => rmdir(folder) }),
				describe: `Could not remove the folder ${folder} that the move created`,
				tolerateMissing: true,
				special: {
					codes: ["ENOTEMPTY", "EEXIST"],
					line: `${folder}, which the move created, is no longer empty and was left.`,
				},
			}),
		);
	}

	if (staging !== null) {
		for (const edit of staging.staged) {
			note(
				await attempt({
					run: () => retryLocked({ run: () => unlink(edit.stagedAbs) }),
					describe: `Could not remove the staged file ${edit.stagedAbs}`,
					tolerateMissing: true,
				}),
			);
		}
		if (!keptBack) {
			note(
				await attempt({
					run: () => retryLocked({ run: () => rmdir(staging.folder) }),
					describe: `Could not remove the staging folder ${staging.folder}`,
					tolerateMissing: true,
				}),
			);
		}
	}

	return leftovers;
}
