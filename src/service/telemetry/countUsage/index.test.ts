import { describe, it, expect } from "vitest";
import type { ObserverEvent } from "@/types/index.js";
import toolNames from "@/util/toolNames/index.js";
import type { DayTally, PhaseName, SessionEvents } from "../types/index.js";
import countUsage from "./index.js";

const PHASES = [
	"spec", "research", "synthesize", "structure", "plan", "build", "qa", "fix", "align", "refactor", "cleanup",
] as PhaseName[];
const DAY = "2026-12-01";
const EMPTY_TALLY: DayTally = { toolCalls: {}, agents: { "claude-code": 0, cursor: 0, other: 0 } };

let seq = 0;
function makeEvent(kind: string, minute: number, overrides: Record<string, unknown> = {}): ObserverEvent {
	seq += 1;
	return {
		v: 2,
		ts: new Date(Date.UTC(2026, 11, 1, 10, minute)).toISOString(),
		sessionId: "s",
		seq,
		pid: 1,
		kind,
		...overrides,
	} as ObserverEvent;
}

/** A session of `minutes` length that starts `phaseCount` unfinished phases. */
function makeSession(sessionId: string, minutes: number, phaseCount: number): SessionEvents {
	const events: ObserverEvent[] = [makeEvent("prompt", 0, { sessionId, text: "hello" })];
	for (let i = 0; i < phaseCount; i += 1) {
		events.push(
			makeEvent("phase_started", 1, { sessionId, pipeline: "p", phase: "build", agent: "a", module: `m${i}` }),
		);
	}
	events.push(makeEvent("prompt", minutes, { sessionId, text: "bye" }));
	return { sessionId, events };
}

function nonZero(record: Record<string, number>) {
	return Object.fromEntries(Object.entries(record).filter(([, n]) => n !== 0));
}

describe("countUsage", () => {
	it("gives the same output for the same input twice", () => {
		const input = {
			day: DAY,
			sessions: [makeSession("a", 12, 3)],
			tally: { ...EMPTY_TALLY, toolCalls: { aide_read: 4 } },
			phases: PHASES,
		};
		expect(countUsage(input)).toEqual(countUsage(input));
	});

	it("buckets two sessions of 12 and 50 minutes with 3 and 9 phases", () => {
		const counts = countUsage({
			day: DAY,
			sessions: [makeSession("a", 12, 3), makeSession("b", 50, 9)],
			tally: EMPTY_TALLY,
			phases: PHASES,
		});
		expect(counts.sessions).toBe(2);
		expect(nonZero(counts.sessionLength)).toEqual({ "5-15m": 1, "15-60m": 1 });
		expect(nonZero(counts.phasesPerSession)).toEqual({ "3-5": 1, "6-10": 1 });
		expect(counts.phases.build).toBe(12);
	});

	it("gives every key at zero for an empty day", () => {
		const counts = countUsage({ day: DAY, sessions: [], tally: EMPTY_TALLY, phases: PHASES });
		expect(counts.sessions).toBe(0);
		expect(Object.keys(counts.phases)).toEqual(PHASES);
		expect(Object.keys(counts.phaseDurations)).toEqual(PHASES);
		expect(Object.keys(counts.toolCalls).sort()).toEqual([...toolNames, "unknown"].sort());
		expect(Object.keys(counts.sessionLength)).toHaveLength(5);
		expect(Object.keys(counts.phasesPerSession)).toHaveLength(5);
		const leaves = (value: unknown): number[] =>
			typeof value === "number" ? [value] : Object.values(value as object).flatMap(leaves);
		expect(leaves(counts).every((n) => n === 0)).toBe(true);
	});

	it("folds the tool tally into registered names and unknown, and passes agents through", () => {
		const counts = countUsage({
			day: DAY,
			sessions: [],
			tally: {
				toolCalls: { aide_read: 40, made_up: 2, unknown: 1 },
				agents: { "claude-code": 2, cursor: 1, other: 0 },
			},
			phases: PHASES,
		});
		expect(counts.toolCalls.aide_read).toBe(40);
		expect(counts.toolCalls.unknown).toBe(3);
		expect(counts.agents).toEqual({ "claude-code": 2, cursor: 1, other: 0 });
	});

	it("counts QA verdicts, drops a phase outside the handed list and times finished runs", () => {
		const events = [
			makeEvent("phase_started", 0, { pipeline: "p", phase: "plan", agent: "a", module: "m" }),
			makeEvent("phase_finished", 4, { pipeline: "p", phase: "plan", agent: "a", module: "m" }),
			makeEvent("phase_started", 5, { pipeline: "p", phase: "build", agent: "a", module: "m" }),
			makeEvent("phase_started", 6, { pipeline: "p", phase: "spec", agent: "a", module: "m" }),
			makeEvent("qa_verdict", 7, { pipeline: "p", module: "m", verdict: "passed" }),
			makeEvent("qa_verdict", 8, { pipeline: "p", module: "m", verdict: "issues" }),
		];
		const counts = countUsage({
			day: DAY,
			sessions: [{ sessionId: "s", events }],
			tally: EMPTY_TALLY,
			phases: ["plan", "build"] as PhaseName[],
		});
		expect(counts.phases).toEqual({ plan: 1, build: 1 });
		expect(counts.qa).toEqual({ passed: 1, issues: 1 });
		expect(nonZero(counts.phaseDurations.plan)).toEqual({ "1-5m": 1 });
		expect(nonZero(counts.phaseDurations.build)).toEqual({});
		expect(counts.phasesPerSession["3-5"]).toBe(1);
	});

	it("carries no text from the records into the result", () => {
		const events = [
			makeEvent("prompt", 0, { text: "SECRET-PROMPT" }),
			makeEvent("phase_started", 1, {
				pipeline: "p-task-slug", phase: "build", agent: "a", module: "C:/Users/me/secret-project",
			}),
			makeEvent("error", 2, { message: "ENOENT secret error text" }),
		];
		const counts = countUsage({
			day: DAY,
			sessions: [{ sessionId: "s", events }],
			tally: EMPTY_TALLY,
			phases: PHASES,
		});
		const json = JSON.stringify(counts);
		for (const leak of ["SECRET-PROMPT", "p-task-slug", "secret-project", "C:/Users", "ENOENT", "secret error"]) {
			expect(json).not.toContain(leak);
		}
	});

	it("has only keys from the phases, toolNames, unknown or the fixed bucket, agent and QA keys", () => {
		const counts = countUsage({
			day: DAY,
			sessions: [makeSession("a", 12, 3)],
			tally: { toolCalls: { zzz: 1 }, agents: { "claude-code": 1, cursor: 0, other: 0 } },
			phases: PHASES,
		});
		const groups = ["phases", "qa", "toolCalls", "agents", "sessionLength", "phasesPerSession", "phaseDurations"];
		const allowed = new Set<string>([
			...PHASES, ...toolNames, "unknown", "passed", "issues", "claude-code", "cursor", "other",
			"<5m", "5-15m", "15-60m", "1-3h", "3h+", "0", "1-2", "3-5", "6-10", "11+", "<1m", "1-5m", "60m+",
		]);
		const keys = (value: unknown): string[] =>
			typeof value === "object" && value !== null
				? Object.entries(value).flatMap(([k, v]) => [k, ...keys(v)])
				: [];
		const { sessions: _sessions, ...rest } = counts;
		for (const key of keys(rest)) {
			if (!groups.includes(key)) expect(allowed.has(key)).toBe(true);
		}
		expect(Object.keys(counts).sort()).toEqual([...groups, "sessions"].sort());
	});
});
