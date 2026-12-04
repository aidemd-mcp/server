import { describe, it, expect } from "vitest";
import toolNames from "@/util/toolNames/index.js";
import type { PhaseName } from "../../types/index.js";
import zeroCounts from "./index.js";

const phases = ["spec", "plan", "build"] as PhaseName[];

describe("zeroCounts", () => {
	it("has every key present at zero", () => {
		const counts = zeroCounts({ phases });
		expect(counts.sessions).toBe(0);
		expect(counts.phases).toEqual({ spec: 0, plan: 0, build: 0 });
		expect(counts.qa).toEqual({ passed: 0, issues: 0 });
		expect(Object.keys(counts.toolCalls).sort()).toEqual([...toolNames, "unknown"].sort());
		expect(Object.values(counts.toolCalls).every((n) => n === 0)).toBe(true);
		expect(counts.agents).toEqual({ "claude-code": 0, cursor: 0, other: 0 });
		expect(counts.sessionLength).toEqual({ "<5m": 0, "5-15m": 0, "15-60m": 0, "1-3h": 0, "3h+": 0 });
		expect(counts.phasesPerSession).toEqual({ "0": 0, "1-2": 0, "3-5": 0, "6-10": 0, "11+": 0 });
		const durations = { "<1m": 0, "1-5m": 0, "5-15m": 0, "15-60m": 0, "60m+": 0 };
		expect(counts.phaseDurations).toEqual({ spec: durations, plan: durations, build: durations });
	});

	it("does not share one duration object between phases", () => {
		const counts = zeroCounts({ phases });
		expect(counts.phaseDurations.spec).not.toBe(counts.phaseDurations.plan);
	});
});
