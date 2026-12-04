import { describe, it, expect } from "vitest";
import type { ObserverEvent } from "@/types/index.js";
import pairPhaseRuns from "./index.js";

let seq = 0;
function makePhaseEvent(
	kind: "phase_started" | "phase_finished",
	phase: string,
	minute: number,
	overrides: Record<string, unknown> = {},
): ObserverEvent {
	seq += 1;
	return {
		v: 2,
		ts: new Date(Date.UTC(2026, 11, 1, 10, minute)).toISOString(),
		sessionId: "s1",
		seq,
		pid: 1,
		kind,
		pipeline: "p",
		phase,
		agent: "a",
		module: "m1",
		...overrides,
	} as ObserverEvent;
}

describe("pairPhaseRuns", () => {
	it("pairs plan 4 minutes and build 20 minutes", () => {
		const runs = pairPhaseRuns([
			makePhaseEvent("phase_started", "plan", 0),
			makePhaseEvent("phase_finished", "plan", 4),
			makePhaseEvent("phase_started", "build", 5),
			makePhaseEvent("phase_finished", "build", 25),
		]);
		expect(runs).toEqual([
			{ phase: "plan", minutes: 4 },
			{ phase: "build", minutes: 20 },
		]);
	});

	it("leaves an unfinished start untimed", () => {
		const runs = pairPhaseRuns([
			makePhaseEvent("phase_started", "build", 0),
			makePhaseEvent("phase_finished", "build", 20),
			makePhaseEvent("phase_started", "build", 21),
		]);
		expect(runs).toEqual([{ phase: "build", minutes: 20 }]);
	});

	it("pairs interleaved builds of different modules by module", () => {
		const runs = pairPhaseRuns([
			makePhaseEvent("phase_started", "build", 0, { module: "a" }),
			makePhaseEvent("phase_started", "build", 2, { module: "b" }),
			makePhaseEvent("phase_finished", "build", 10, { module: "b" }),
			makePhaseEvent("phase_finished", "build", 30, { module: "a" }),
		]);
		expect(runs).toEqual([
			{ phase: "build", minutes: 8 },
			{ phase: "build", minutes: 30 },
		]);
	});

	it("closes the earliest open start with the same key", () => {
		const runs = pairPhaseRuns([
			makePhaseEvent("phase_started", "build", 0),
			makePhaseEvent("phase_started", "build", 5),
			makePhaseEvent("phase_finished", "build", 10),
		]);
		expect(runs).toEqual([{ phase: "build", minutes: 10 }]);
	});

	it("ignores a finish with no start", () => {
		expect(pairPhaseRuns([makePhaseEvent("phase_finished", "qa", 3)])).toEqual([]);
	});

	it("does not join across pipelines, and treats an absent pipeline as its own key", () => {
		const runs = pairPhaseRuns([
			makePhaseEvent("phase_started", "build", 0, { pipeline: "x" }),
			makePhaseEvent("phase_finished", "build", 5, { pipeline: "y" }),
			makePhaseEvent("phase_started", "build", 6, { pipeline: undefined, v: 1 }),
			makePhaseEvent("phase_finished", "build", 9, { pipeline: undefined, v: 1 }),
		]);
		expect(runs).toEqual([{ phase: "build", minutes: 3 }]);
	});

	it("never returns the module", () => {
		const runs = pairPhaseRuns([
			makePhaseEvent("phase_started", "build", 0, { module: "src/secret/path" }),
			makePhaseEvent("phase_finished", "build", 1, { module: "src/secret/path" }),
		]);
		expect(JSON.stringify(runs)).not.toContain("secret");
	});
});
