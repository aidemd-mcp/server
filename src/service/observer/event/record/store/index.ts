import { SCHEMA_VERSION } from "@/service/observer/event/shared/schema/index.js";
import type {
	MovedEventInput,
	ObserverEvent,
	ObserverEventInput,
} from "@/service/observer/event/shared/schema/index.js";
import getSession from "@/service/observer/event/record/session/index.js";
import appendLine from "@/service/observer/event/record/appendLine/index.js";
import postToObserver from "@/service/observer/event/record/postToObserver/index.js";

/**
 * Stamp one already-valid event, append it to this session's log in seq order,
 * then tell a running observer whether or not the append succeeded. Both
 * intakes of the event module (`record` for what an agent reports, `move` for
 * what a finished move records) end here, so a stored line is stamped one way.
 * A seq is consumed even if the append fails: a gap is harmless, reusing a
 * number is not. It never throws: `appendLine` and `postToObserver` turn every
 * failure into a value.
 */
export default async function store({
	projectRoot,
	event,
}: {
	projectRoot: string;
	event: ObserverEventInput | MovedEventInput;
}): Promise<{ written: boolean; delivered: boolean; detail?: string }> {
	// 1. Stamp.
	const session = getSession();
	const stamped: ObserverEvent = {
		v: SCHEMA_VERSION,
		ts: new Date().toISOString(),
		sessionId: session.sessionId,
		seq: session.nextSeq(),
		pid: session.pid,
		...event,
	};

	// 2. Append first, one at a time in seq order.
	const appended = await session.enqueue(() => appendLine({ projectRoot, event: stamped }));

	// 3. Then notify the observer, whether or not the append succeeded.
	const delivered = await postToObserver({ projectRoot, event: stamped });

	if (appended.written) return { written: true, delivered };
	return { written: false, delivered, detail: appended.detail };
}
