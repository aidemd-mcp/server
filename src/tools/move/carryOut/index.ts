import { lstat, mkdir, readdir, rename, rmdir } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import describeError from "@/util/describeError/index.js";
import retryLocked from "@/util/retryLocked/index.js";
import type { MovePlan, StagedEdit } from "../types/index.js";
import checkFolder from "./checkFolder/index.js";
import replaceUnchanged from "./replaceUnchanged/index.js";
import rollBack from "./rollBack/index.js";
import stageEdits from "./stageEdits/index.js";

type Outcome = { kind: "moved"; stagingLeft: string | null } | { kind: "failed"; error: string; leftovers: string[] };

/** What has been done so far, which is all a roll back needs. */
type Progress = {
	staging: { folder: string; staged: StagedEdit[] } | null;
	createdFolders: string[];
	moved: boolean;
	swapped: StagedEdit[];
};

/** Throws the first difference `checkFolder` found, so the move undoes itself. */
async function requireMatch({ difference }: { difference: Promise<string | null> }): Promise<void> {
	const found = await difference;
	if (found !== null) throw new Error(found);
}

/** Throws when something already holds the destination's name. */
async function requireAbsent({ plan }: { plan: MovePlan }): Promise<void> {
	const present = await lstat(plan.toAbs).then(
		() => true,
		(error: NodeJS.ErrnoException) => {
			if (error.code === "ENOENT") return false;
			throw error;
		},
	);
	if (present) throw new Error(`${plan.to} appeared after the move was previewed.`);
}

/** Throws unless the old place is gone (for a case-only rename: unless the parent lists the new spelling). */
async function requireGone({ plan }: { plan: MovePlan }): Promise<void> {
	if (plan.caseOnly) {
		const names = await readdir(dirname(plan.toAbs));
		if (!names.includes(basename(plan.toAbs))) throw new Error(`${plan.to} is not listed under its new spelling.`);
		return;
	}
	const stillThere = await lstat(plan.fromAbs).then(
		() => true,
		(error: NodeJS.ErrnoException) => {
			if (error.code === "ENOENT") return false;
			throw error;
		},
	);
	if (stillThere) throw new Error(`${plan.from} is still there after the move.`);
}

/**
 * Carries out a prepared move, all or nothing, and never throws. The edited specs' new bytes
 * are staged beside the folder first; then the missing folders above the destination are created,
 * the destination is checked to be absent and the source to be exactly the plan, the folder is
 * renamed (one step on one disk, never a copy), the new place is checked before anything in it is
 * touched, each staged file is renamed over its original, and the new place is checked again with
 * the edits. A staged file replaces its spec only while the spec still holds the bytes the move
 * read (`replaceUnchanged`, compared again on every retry): a spec changed by anyone else fails
 * the move with `{project path} changed while the move was running.`, and a spec counts as swapped
 * only once replaced. Any failure or difference undoes every step through `rollBack`; the failure
 * carries what could not be put back, empty when the project is as it was. A staging folder that cannot be
 * removed after a finished move is reported as `stagingLeft`, not as a failure.
 *
 * Accepted limit off Windows: a program that opened a spec before the move and writes to it
 * through that same handle after its corrected bytes took its place writes to no file on disk.
 * Windows refuses the rename while such a handle is open, and the move is undone.
 */
export default async function carryOut({ plan }: { plan: MovePlan }): Promise<Outcome> {
	const progress: Progress = { staging: null, createdFolders: [], moved: false, swapped: [] };
	try {
		const staging = await stageEdits({ plan });
		progress.staging = { folder: staging.folder, staged: staging.staged };
		if (staging.failure !== null) throw new Error(staging.failure);

		for (const rel of plan.newFolders) {
			const abs = join(plan.root, rel);
			await mkdir(abs);
			progress.createdFolders.push(abs);
		}
		if (!plan.caseOnly) await requireAbsent({ plan });
		await requireMatch({ difference: checkFolder({ dir: plan.fromAbs, plan, edited: false }) });

		await retryLocked({ run: () => rename(plan.fromAbs, plan.toAbs) });
		progress.moved = true;
		await requireMatch({ difference: checkFolder({ dir: plan.toAbs, plan, edited: false }) });

		for (const edit of staging.staged) {
			const swap = await replaceUnchanged({
				fileAbs: edit.stagedAbs,
				targetAbs: join(plan.toAbs, edit.rel),
				expected: edit.original,
			});
			if (swap.kind === "differs") throw new Error(`${plan.to}/${edit.rel} changed while the move was running.`);
			progress.swapped.push(edit);
		}
		await requireMatch({ difference: checkFolder({ dir: plan.toAbs, plan, edited: true }) });
		await requireGone({ plan });

		const stagingLeft = await retryLocked({ run: () => rmdir(staging.folder) }).then(
			() => null,
			() => staging.folder,
		);
		return { kind: "moved", stagingLeft };
	} catch (error) {
		const leftovers = await rollBack({ plan, ...progress });
		return { kind: "failed", error: describeError({ error }), leftovers };
	}
}
