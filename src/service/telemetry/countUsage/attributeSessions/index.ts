import type { ObserverEvent } from "@/types/index.js";
import format from "@/util/utcDate/format/index.js";

import type { SessionEvents } from "../../types/index.js";

/**
 * The sessions that belong to `day`: entries sharing a `sessionId` are merged
 * into one (one copy per `seq`), each session's events are ordered by `seq`,
 * and a session is kept when its first event's UTC date is `day`, so a session
 * is counted once, on the day it started (brief commitment 11).
 */
export default function attributeSessions({
	day,
	sessions,
}: {
	day: string;
	sessions: SessionEvents[];
}): SessionEvents[] {
	const bySession = new Map<string, Map<number, ObserverEvent>>();
	for (const { sessionId, events } of sessions) {
		const merged = bySession.get(sessionId) ?? new Map<number, ObserverEvent>();
		for (const event of events) {
			if (!merged.has(event.seq)) merged.set(event.seq, event);
		}
		bySession.set(sessionId, merged);
	}

	const attributed: SessionEvents[] = [];
	for (const [sessionId, bySeq] of bySession) {
		const events = [...bySeq.values()].sort((a, b) => a.seq - b.seq);
		if (events.length === 0) continue;
		if (format({ at: new Date(events[0].ts) }) !== day) continue;
		attributed.push({ sessionId, events });
	}
	return attributed;
}
