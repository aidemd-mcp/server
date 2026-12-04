import { describe, it, expect } from "vitest";
import pickBucket from "./index.js";
import { SESSION_LENGTH, PHASES_PER_SESSION, PHASE_DURATION } from "../buckets/index.js";

describe("pickBucket", () => {
	it.each([
		[SESSION_LENGTH, -3, "<5m"],
		[SESSION_LENGTH, 0, "<5m"],
		[SESSION_LENGTH, 4.999, "<5m"],
		[SESSION_LENGTH, 5, "5-15m"],
		[SESSION_LENGTH, 14.999, "5-15m"],
		[SESSION_LENGTH, 15, "15-60m"],
		[SESSION_LENGTH, 59.999, "15-60m"],
		[SESSION_LENGTH, 60, "1-3h"],
		[SESSION_LENGTH, 179.9, "1-3h"],
		[SESSION_LENGTH, 180, "3h+"],
		[SESSION_LENGTH, 100000, "3h+"],
		[PHASES_PER_SESSION, -1, "0"],
		[PHASES_PER_SESSION, 0, "0"],
		[PHASES_PER_SESSION, 1, "1-2"],
		[PHASES_PER_SESSION, 2, "1-2"],
		[PHASES_PER_SESSION, 3, "3-5"],
		[PHASES_PER_SESSION, 5, "3-5"],
		[PHASES_PER_SESSION, 6, "6-10"],
		[PHASES_PER_SESSION, 10, "6-10"],
		[PHASES_PER_SESSION, 11, "11+"],
		[PHASES_PER_SESSION, 400, "11+"],
		[PHASE_DURATION, -0.5, "<1m"],
		[PHASE_DURATION, 0, "<1m"],
		[PHASE_DURATION, 0.99, "<1m"],
		[PHASE_DURATION, 1, "1-5m"],
		[PHASE_DURATION, 4.999, "1-5m"],
		[PHASE_DURATION, 5, "5-15m"],
		[PHASE_DURATION, 14.999, "5-15m"],
		[PHASE_DURATION, 15, "15-60m"],
		[PHASE_DURATION, 59.999, "15-60m"],
		[PHASE_DURATION, 60, "60m+"],
		[PHASE_DURATION, 5000, "60m+"],
	] as const)("case %# picks the bucket whose lower bound is at or below the value", (edges, value, expected) => {
		expect(pickBucket({ value, edges })).toBe(expected);
	});

	it.each([
		["session length", SESSION_LENGTH],
		["phases per session", PHASES_PER_SESSION],
		["phase duration", PHASE_DURATION],
	] as const)("%s edges ascend from zero", (_name, edges) => {
		expect(edges[0].from).toBe(0);
		for (let i = 1; i < edges.length; i++) {
			expect(edges[i].from).toBeGreaterThan(edges[i - 1].from);
		}
	});
});
