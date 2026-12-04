import { describe, it, expect } from "vitest";
import type { ObserverEvent } from "@/types/index.js";
import attributeSessions from "./index.js";

function makeEvent(seq: number, ts: string, overrides: Record<string, unknown> = {}): ObserverEvent {
	return {
		v: 2,
		ts,
		sessionId: "s1",
		seq,
		pid: 1,
		kind: "prompt",
		text: "secret prompt",
		...overrides,
	} as ObserverEvent;
}

describe("attributeSessions", () => {
	it("keeps a session that crosses midnight on its start day only", () => {
		const sessions = [
			{ sessionId: "s1", events: [makeEvent(1, "2026-12-01T23:40:00.000Z"), makeEvent(2, "2026-12-02T01:10:00.000Z")] },
		];
		expect(attributeSessions({ day: "2026-12-01", sessions })).toHaveLength(1);
		expect(attributeSessions({ day: "2026-12-02", sessions })).toHaveLength(0);
	});

	it("merges the same session handed twice with overlapping seqs into one", () => {
		const live = { sessionId: "s1", events: [makeEvent(1, "2026-12-01T10:00:00.000Z"), makeEvent(2, "2026-12-01T10:05:00.000Z")] };
		const archived = { sessionId: "s1", events: [makeEvent(2, "2026-12-01T10:05:00.000Z"), makeEvent(3, "2026-12-01T10:09:00.000Z")] };
		const result = attributeSessions({ day: "2026-12-01", sessions: [live, archived] });
		expect(result).toHaveLength(1);
		expect(result[0].events.map((event) => event.seq)).toEqual([1, 2, 3]);
	});

	it("orders events by seq", () => {
		const result = attributeSessions({
			day: "2026-12-01",
			sessions: [{ sessionId: "s1", events: [makeEvent(2, "2026-12-01T10:05:00.000Z"), makeEvent(1, "2026-12-01T10:00:00.000Z")] }],
		});
		expect(result[0].events.map((event) => event.seq)).toEqual([1, 2]);
	});

	it("excludes a session whose first event is the previous day", () => {
		const sessions = [{ sessionId: "s1", events: [makeEvent(1, "2026-11-30T23:59:00.000Z"), makeEvent(2, "2026-12-01T00:30:00.000Z")] }];
		expect(attributeSessions({ day: "2026-12-01", sessions })).toEqual([]);
	});

	it("drops sessions with no events", () => {
		expect(attributeSessions({ day: "2026-12-01", sessions: [{ sessionId: "s1", events: [] }] })).toEqual([]);
	});
});
