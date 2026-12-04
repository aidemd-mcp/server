import readDay from "@/service/telemetry/recordToolCall/readDay/index.js";
import countUsage from "@/service/telemetry/countUsage/index.js";
import describeRuntime from "@/service/telemetry/shared/describeRuntime/index.js";
import buildPayload from "@/service/telemetry/shared/buildPayload/index.js";
import type { UsagePayload } from "@/service/telemetry/types/index.js";
import format from "@/util/utcDate/format/index.js";
import isDate from "@/util/utcDate/isDate/index.js";
import dedupeSessions from "./dedupeSessions/index.js";
import listPhases from "./listPhases/index.js";
import readSessionLogs from "./readSessionLogs/index.js";

/**
 * Composes one finished UTC day's anonymous usage payload (brief commitments 13
 * and 27). It is the only way a ping is composed: the observer's daily send and
 * `aidemd-mcp telemetry status` both call it, so what status shows is exactly
 * what would be sent. Reads every project's live and archived session logs and
 * the day's tool tally, counts each session once, and wraps the counts in the
 * envelope. Reads only: writes and prunes nothing, and no path, name or log text
 * reaches the result. Rejects, before any read, for a day that is not a real
 * date or is today or later, and rejects when a reader does (a day built from
 * some projects' logs would be partial), so the caller claims nothing.
 */
export default async function composePing<Id extends string | null>({
	day,
	installId,
}: {
	day: string;
	installId: Id;
}): Promise<UsagePayload<Id>> {
	// 1. Refuse a day that is not a finished UTC day, before touching the disk.
	if (!isDate(day) || day >= format({ at: new Date() })) {
		throw new Error(`Cannot compose a ping for "${day}": not a finished UTC day.`);
	}

	// 2. Read every project's session logs and the day's tool tally, together.
	const [logs, tally] = await Promise.all([readSessionLogs(), readDay({ day })]);

	// 3. Count each session once, however many logs it spans.
	const sessions = dedupeSessions({ logs });

	// 4. Add the day up against the phases the event schema reports.
	const counts = countUsage({ day, sessions, tally, phases: listPhases() });

	// 5. Collect the runtime facts and wrap everything in the envelope.
	const runtime = await describeRuntime();
	return buildPayload({ day, installId, runtime, counts });
}
