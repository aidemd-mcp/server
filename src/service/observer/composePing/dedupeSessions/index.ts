import type { SessionLog } from "@/service/observer/event/types/index.js";
import type { SessionEvents } from "@/service/telemetry/types/index.js";

/**
 * Reduces every project's live and archived session logs to one entry per
 * `sessionId`: events united by `seq` (one copy each) in `seq` order. Only
 * `sessionId` and `events` survive, so no root, key, liveness or other log
 * field travels into telemetry (brief commitments 11, 13). A session with no
 * events (an `unreadable` log) is dropped. Pure: no clock, no disk.
 */
export default function dedupeSessions({ logs }: { logs: SessionLog[] }): SessionEvents[] {
	// 1. Group each log's events by session id, one copy per seq.
	const bySession = new Map<string, Map<number, SessionEvents["events"][number]>>();
	for (const log of logs) {
		const events = bySession.get(log.sessionId) ?? new Map();
		for (const event of log.events) {
			if (!events.has(event.seq)) events.set(event.seq, event);
		}
		bySession.set(log.sessionId, events);
	}

	// 2. Order each session's events by seq and keep only sessions that have any.
	const sessions: SessionEvents[] = [];
	for (const [sessionId, events] of bySession) {
		if (events.size === 0) continue;
		sessions.push({ sessionId, events: [...events.values()].sort((a, b) => a.seq - b.seq) });
	}
	return sessions;
}
