import { describe, it, expect } from "vitest";
import type { ObserverEvent } from "@/types/index.js";
import measureSession from "./index.js";

let seq = 0;
function makeEvent(kind: string, minute: number, overrides: Record<string, unknown> = {}): ObserverEvent {
	seq += 1;
	return {
		v: 2,
		ts: new Date(Date.UTC(2026, 11, 1, 23, 40 + minute)).toISOString(),
		sessionId: "s1",
		seq,
		pid: 1,
		kind,
		...overrides,
	} as ObserverEvent;
}

const phase = (kind: string, name: string, minute: number, module = "m") =>
	makeEvent(kind, minute, { pipeline: "p", phase: name, agent: "a", module });

describe("measureSession", () => {
	it("measures a session from 23:40 to 01:10 at 90 minutes", () => {
		const measure = measureSession({
			sessionId: "s1",
			events: [makeEvent("prompt", 0, { text: "hi" }), makeEvent("prompt", 90, { text: "bye" })],
		});
		expect(measure.minutes).toBe(90);
	});

	it("counts runs by phase, timed runs apart from unfinished ones, and QA verdicts", () => {
		const measure = measureSession({
			sessionId: "s1",
			events: [
				phase("phase_started", "plan", 0),
				phase("phase_finished", "plan", 4),
				phase("phase_started", "build", 5),
				phase("phase_finished", "build", 25),
				phase("phase_started", "build", 26),
				makeEvent("qa_verdict", 27, { pipeline: "p", module: "m", verdict: "passed" }),
				makeEvent("qa_verdict", 28, { pipeline: "p", module: "m", verdict: "issues" }),
				makeEvent("qa_verdict", 29, { pipeline: "p", module: "m", verdict: "issues" }),
			],
		});
		expect(measure.phaseRuns).toEqual({ plan: 1, build: 2 });
		expect(measure.timedRuns).toEqual([
			{ phase: "plan", minutes: 4 },
			{ phase: "build", minutes: 20 },
		]);
		expect(measure.qa).toEqual({ passed: 1, issues: 2 });
	});

	it("carries no prompt, module or message text", () => {
		const measure = measureSession({
			sessionId: "s1",
			events: [
				makeEvent("prompt", 0, { text: "my secret prompt" }),
				phase("phase_started", "build", 1, "src/secret/module"),
				makeEvent("error", 2, { message: "secret failure" }),
			],
		});
		expect(JSON.stringify(measure)).not.toContain("secret");
	});
});
