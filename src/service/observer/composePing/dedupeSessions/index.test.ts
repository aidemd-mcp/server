import { describe, it, expect } from "vitest";
import type { ObserverEvent } from "@/types/index.js";
import type { SessionLog } from "@/service/observer/event/types/index.js";
import dedupeSessions from "./index.js";

function makeEvent({ seq, kind = "prompt", sessionId = "s1" }: { seq: number; kind?: string; sessionId?: string }): ObserverEvent {
	return {
		v: 2,
		ts: `2026-12-03T10:0${seq}:00.000Z`,
		sessionId,
		seq,
		pid: 1,
		kind,
		text: "secret prompt",
	} as ObserverEvent;
}

function makeLog({
	sessionId = "s1",
	events = [],
	unreadable = false,
}: {
	sessionId?: string;
	events?: ObserverEvent[];
	unreadable?: boolean;
}): SessionLog {
	return {
		sessionId,
		started: null,
		events,
		skippedLines: 2,
		liveness: { state: "ended", lastActivityAt: null, quietMinutes: 0, maybeStuck: false },
		unreadable,
	};
}

const seqs = (events: ObserverEvent[]) => events.map((event) => event.seq);

describe("dedupeSessions", () => {
	it("unites one session split across a live and an archived log, each seq once and in order", () => {
		const live = makeLog({ events: [1, 2, 3, 4].map((seq) => makeEvent({ seq })) });
		const archived = makeLog({ events: [3, 4, 5, 6].map((seq) => makeEvent({ seq })) });
		const result = dedupeSessions({ logs: [archived, live] });
		expect(result).toHaveLength(1);
		expect(seqs(result[0].events)).toEqual([1, 2, 3, 4, 5, 6]);
	});

	it("does not double a log handed twice", () => {
		const log = makeLog({ events: [1, 2].map((seq) => makeEvent({ seq })) });
		const result = dedupeSessions({ logs: [log, log] });
		expect(result).toHaveLength(1);
		expect(seqs(result[0].events)).toEqual([1, 2]);
	});

	it("keeps two different sessions apart", () => {
		const result = dedupeSessions({
			logs: [
				makeLog({ sessionId: "s1", events: [makeEvent({ seq: 1, sessionId: "s1" })] }),
				makeLog({ sessionId: "s2", events: [makeEvent({ seq: 1, sessionId: "s2" })] }),
			],
		});
		expect(result.map((session) => session.sessionId).sort()).toEqual(["s1", "s2"]);
	});

	it("takes the readable events when an unreadable log shares the id", () => {
		const result = dedupeSessions({
			logs: [makeLog({ unreadable: true }), makeLog({ events: [makeEvent({ seq: 1 })] })],
		});
		expect(result).toHaveLength(1);
		expect(seqs(result[0].events)).toEqual([1]);
	});

	it("drops an unreadable log that stands alone", () => {
		expect(dedupeSessions({ logs: [makeLog({ unreadable: true })] })).toEqual([]);
	});

	it("returns objects with exactly the keys sessionId and events", () => {
		const result = dedupeSessions({ logs: [makeLog({ events: [makeEvent({ seq: 1 })] })] });
		expect(Object.keys(result[0]).sort()).toEqual(["events", "sessionId"]);
	});
});
