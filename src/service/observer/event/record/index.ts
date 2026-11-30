import { inputSchema } from "@/service/observer/event/shared/schema/index.js";
import type { RecordOutcome } from "@/service/observer/event/types/index.js";
import getSession from "@/service/observer/event/record/session/index.js";
import readPreviouslyEnded from "@/service/observer/event/record/readPreviouslyEnded/index.js";
import store from "@/service/observer/event/record/store/index.js";

/**
 * Record one pipeline event: validate it, stamp it, append it to this session's
 * log outside the project, then tell a running observer. An ended session is
 * not refused: the event is recorded and the outcome carries `previouslyEnded`
 * (the caller's conversation holds an ended mark) so the tool can tell the agent
 * to run the start check; recording never reopens (brief #121, #135). Every
 * outcome names the session id, so the tool can tag its reply (brief #90).
 *
 * A `folder_moved` report is refused as `move-refused`: only a finished move
 * records one, through `move`.
 *
 * It never throws: recording must never fail or slow the pipeline, so every
 * outcome is a value. The log comes first: the line is on disk before the
 * observer hears of it, so the log is the source of truth and the live view
 * is a best-effort copy. The post is still attempted when the append failed
 * (the reply then says `write-failed`), and it is capped by `postToObserver`.
 */
export default async function record({
	projectRoot,
	input,
}: {
	projectRoot: string;
	input: unknown;
}): Promise<RecordOutcome> {
	// 1. Session. Created before validation so every outcome, even `invalid`,
	// names it (brief #90).
	const session = getSession();
	const { sessionId } = session;

	// 2. Validate. Nothing is written or posted for an invalid input.
	const parsed = inputSchema.safeParse(input);
	if (!parsed.success) {
		// A move records itself when it finishes; an agent's report of one is refused.
		if (isFolderMovedInput(input)) return { logged: "move-refused", delivered: false, sessionId, previouslyEnded: false };
		const detail = parsed.error.issues
			.map((issue) => `${issue.path.join(".")}: ${issue.message}`)
			.join("; ");
		return { logged: "invalid", delivered: false, sessionId, previouslyEnded: false, detail };
	}
	const event = parsed.data;

	// 3. Start the previously-ended read now; it runs beside the append and is
	// awaited only when the outcome is built, so it never delays a recording.
	const previouslyEnded = readPreviouslyEnded({ projectRoot, sessionId });

	// 4. One `session_started` per process; claim it before any further await
	// so two concurrent calls cannot both pass.
	if (event.kind === "session_started") {
		if (session.startedRecorded) return { logged: "repeat-session-start", delivered: false, sessionId, previouslyEnded: await previouslyEnded };
		session.startedRecorded = true;
	}

	// 5. Stamp, append, then notify the observer.
	const stored = await store({ projectRoot, event });

	// 6. Report.
	if (stored.written) return { logged: "written", delivered: stored.delivered, sessionId, previouslyEnded: await previouslyEnded };
	return { logged: "write-failed", delivered: stored.delivered, sessionId, previouslyEnded: await previouslyEnded, detail: stored.detail };
}

/** True when the input names the `folder_moved` kind, whatever its other fields. */
function isFolderMovedInput(input: unknown): boolean {
	return typeof input === "object" && input !== null && (input as { kind?: unknown }).kind === "folder_moved";
}
