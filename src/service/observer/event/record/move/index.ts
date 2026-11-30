import { movedInputSchema } from "@/service/observer/event/shared/schema/index.js";
import type { MoveOutcome } from "@/service/observer/event/types/index.js";
import getSession from "@/service/observer/event/record/session/index.js";
import store from "@/service/observer/event/record/store/index.js";

/**
 * Record a finished folder move as a `folder_moved` event. Only the move
 * operation calls it: an agent's report of the kind is refused by `record`.
 * Nothing is written before the session's `session_started` was recorded in
 * this process (`not-started`), a bad path is `invalid`, and an ended mark
 * does not stop it: there is no agent reply to flag. It never throws.
 */
export default async function move({
	projectRoot,
	from,
	to,
}: {
	projectRoot: string;
	from: string;
	to: string;
}): Promise<MoveOutcome> {
	// 1. Only a session that has started records.
	if (!getSession().startedRecorded) return { logged: "not-started", delivered: false };

	// 2. Validate the folders.
	const parsed = movedInputSchema.safeParse({ kind: "folder_moved", from, to });
	if (!parsed.success) return { logged: "invalid", delivered: false };

	// 3. Stamp, append, post.
	const stored = await store({ projectRoot, event: parsed.data });
	return { logged: stored.written ? "written" : "write-failed", delivered: stored.delivered };
}
