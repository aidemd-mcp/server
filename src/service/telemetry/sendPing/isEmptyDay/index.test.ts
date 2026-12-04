import { describe, it, expect } from "vitest";
import isEmptyDay from "./index.js";
import type { UsagePayload } from "@/service/telemetry/types/index.js";

function makePayload(overrides: Partial<UsagePayload<string | null>> = {}): UsagePayload<string | null> {
	return {
		schema: 1,
		installId: "8b0c5f0e-3c1e-4a57-9b1d-2f1f6e0a4c3d",
		day: "2026-12-09",
		aidemdVersion: "0.26.0",
		launch: "global",
		os: "linux",
		node: 22,
		sessions: 0,
		phases: {} as UsagePayload["phases"],
		qa: { passed: 0, issues: 0 },
		toolCalls: { aide_read: 0, aide_discover: 0, unknown: 0 } as UsagePayload["toolCalls"],
		agents: { "claude-code": 0, cursor: 0, other: 0 },
		sessionLength: {} as UsagePayload["sessionLength"],
		phasesPerSession: {} as UsagePayload["phasesPerSession"],
		phaseDurations: {} as UsagePayload["phaseDurations"],
		...overrides,
	};
}

describe("isEmptyDay", () => {
	it("is true with zero sessions and zero tool calls", () => {
		expect(isEmptyDay(makePayload())).toBe(true);
	});

	it("is false with a session", () => {
		expect(isEmptyDay(makePayload({ sessions: 1 }))).toBe(false);
	});

	it("is false with a tool call", () => {
		const toolCalls = { aide_read: 1, aide_discover: 0, unknown: 0 } as UsagePayload["toolCalls"];
		expect(isEmptyDay(makePayload({ toolCalls }))).toBe(false);
	});

	it("is false with only an unknown tool call", () => {
		const toolCalls = { aide_read: 0, aide_discover: 0, unknown: 2 } as UsagePayload["toolCalls"];
		expect(isEmptyDay(makePayload({ toolCalls }))).toBe(false);
	});

	it("stays true when only agents were counted", () => {
		expect(isEmptyDay(makePayload({ agents: { "claude-code": 2, cursor: 1, other: 0 } }))).toBe(true);
	});

	it("accepts a payload with no install id yet", () => {
		expect(isEmptyDay(makePayload({ installId: null }))).toBe(true);
	});
});
