import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import describeError from "@/util/describeError/index.js";
import type { MovePlan, StagedEdit } from "../../types/index.js";

/**
 * Writes every edited spec's new bytes into a staging folder `.{name}.aide-move-{8 hex}` beside
 * the source, never inside it, so the folder's own listing stays exactly the planned one.
 * Never throws: `failure` is the reason it stopped, and `staged` then lists every file it
 * started writing (the one that failed included) so the caller can clean up exactly those.
 */
export default async function stageEdits({
	plan,
}: {
	plan: MovePlan;
}): Promise<{ folder: string; staged: StagedEdit[]; failure: string | null }> {
	const folder = join(dirname(plan.fromAbs), `.${basename(plan.fromAbs)}.aide-move-${randomBytes(4).toString("hex")}`);
	const staged: StagedEdit[] = [];
	try {
		await mkdir(folder);
		for (const [index, edit] of plan.edits.entries()) {
			const entry: StagedEdit = { rel: edit.rel, stagedAbs: join(folder, String(index)), original: edit.original, next: edit.next };
			staged.push(entry);
			await writeFile(entry.stagedAbs, edit.next, { flag: "wx" });
		}
		return { folder, staged, failure: null };
	} catch (error) {
		return { folder, staged, failure: describeError({ error }) };
	}
}
