import { z } from "zod";
import recordMove from "@/service/observer/event/record/move/index.js";
import carryOut from "./carryOut/index.js";
import prepare from "./prepare/index.js";
import type { MoveResult } from "./types/index.js";

export const MoveInput = z.object({
	from: z.string().min(1).describe("The planned module folder to move, relative to the project root"),
	to: z
		.string()
		.min(1)
		.describe("Where the folder goes, relative to the project root, its new name included"),
	confirm: z
		.string()
		.min(1)
		.optional()
		.describe(
			"The confirm code a preview returned. Omit it to preview; pass it only after the user approved that preview",
		),
});

export type MoveInput = z.infer<typeof MoveInput>;

/**
 * Guarded mover for a planned module folder holding only intent specs. Two calls: without
 * `confirm` it only previews, naming every effect (the folders it would create, every entry,
 * each spec's value resets and scope correction, the scopes it leaves and the session record
 * lines that name the old path) with a confirm code that proves exactly that state of the
 * folder; with the code it moves exactly what was previewed, completing or leaving the project
 * as it was. Every call prepares again from the disk, so a code that does not match the folder
 * as it is now, or that no preview gave, refuses as `stale-confirm` and moves nothing. A moved
 * spec is set to proposed and unreviewed; an approval is never raised. A finished move is
 * recorded for the observer on a best-effort basis: whatever the recorder answers, rejects with
 * or throws, the result stays `moved`, because the recording cannot fail a move that finished.
 */
export default async function move(root: string, input: MoveInput): Promise<MoveResult> {
	const prepared = await prepare({ root, from: input.from, to: input.to });
	if (prepared.kind === "refused") {
		return { kind: "refused", from: input.from, to: input.to, refusal: prepared.refusal };
	}

	const { plan } = prepared;
	if (input.confirm === undefined) return { kind: "preview", plan };
	if (input.confirm !== plan.code) {
		return { kind: "refused", from: input.from, to: input.to, refusal: { kind: "stale-confirm" } };
	}

	const outcome = await carryOut({ plan });
	if (outcome.kind === "failed") {
		return { kind: "failed", from: input.from, to: input.to, error: outcome.error, leftovers: outcome.leftovers };
	}

	try {
		await recordMove({ projectRoot: root, from: plan.from, to: plan.to });
	} catch {
		// Best effort: the folder has already moved, so a recorder that rejects or throws cannot change the result.
	}
	return { kind: "moved", plan, stagingLeft: outcome.stagingLeft };
}
