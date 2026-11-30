import { z } from "zod";
import list from "./list/index.js";
import remove from "./remove/index.js";
import type { DiscardResult } from "./types/index.js";

export const DiscardInput = z.object({
	path: z.string().min(1).describe("The proposed module folder to remove, relative to the project root"),
	confirm: z
		.string()
		.min(1)
		.optional()
		.describe(
			"The confirm code a listing returned. Omit it to list; pass it only after the user approved that listing",
		),
});

export type DiscardInput = z.infer<typeof DiscardInput>;

/**
 * Guarded remover for a planned module the user turned down. Two calls: without `confirm`
 * it only lists, in a listing whose confirm code proves exactly that state of the folder
 * (every entry and every byte); with the code it removes exactly what was listed, all or
 * nothing. A code that does not match the folder as it is now, or that no listing gave,
 * refuses as `stale-confirm` and removes nothing, and a folder that holds anything but
 * proposed intent specs is refused in both calls. It never lowers, raises or writes a
 * governed value, an approval included, to make a removal possible.
 */
export default async function discard(root: string, input: DiscardInput): Promise<DiscardResult> {
	const listed = await list({ root, path: input.path });
	if (listed.kind === "refused") return { kind: "refused", path: input.path, refusal: listed.refusal };

	const { listing } = listed;
	if (input.confirm === undefined) return { kind: "listed", listing };
	if (input.confirm !== listing.code) {
		return { kind: "refused", path: input.path, refusal: { kind: "stale-confirm" } };
	}

	const removal = await remove({ listing });
	if (removal.kind === "changed") return { kind: "refused", path: input.path, refusal: { kind: "stale-confirm" } };
	if (removal.kind === "failed") {
		return { kind: "failed", path: input.path, error: removal.error, leftovers: removal.leftovers };
	}
	return { kind: "removed", listing, workLeft: removal.workLeft };
}
