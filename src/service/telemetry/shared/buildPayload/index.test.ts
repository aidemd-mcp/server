import { describe, it, expect } from "vitest";
import type { RuntimeFacts, UsageCounts } from "@/service/telemetry/types/index.js";
import buildPayload from "./index.js";

const SCHEMA_1_KEYS = [
	"schema",
	"installId",
	"day",
	"aidemdVersion",
	"launch",
	"os",
	"node",
	"sessions",
	"phases",
	"qa",
	"toolCalls",
	"agents",
	"sessionLength",
	"phasesPerSession",
	"phaseDurations",
];

function makeRuntime(overrides: Partial<RuntimeFacts> = {}): RuntimeFacts {
	return { aidemdVersion: "0.26.0", launch: "global", os: "win32", node: 22, ...overrides };
}

function makeCounts(overrides: Partial<UsageCounts> = {}): UsageCounts {
	return {
		sessions: 3,
		phases: { spec: 1, research: 0, synthesize: 1, structure: 0, plan: 2, build: 4, qa: 3, fix: 2, align: 0, refactor: 0, cleanup: 1 },
		qa: { passed: 2, issues: 1 },
		toolCalls: { aide_read: 40, aide_discover: 12, unknown: 0 } as UsageCounts["toolCalls"],
		agents: { "claude-code": 2, cursor: 1, other: 0 },
		sessionLength: { "<5m": 0, "5-15m": 1, "15-60m": 1, "1-3h": 1, "3h+": 0 },
		phasesPerSession: { "0": 0, "1-2": 0, "3-5": 2, "6-10": 1, "11+": 0 },
		phaseDurations: {} as UsageCounts["phaseDurations"],
		...overrides,
	};
}

describe("buildPayload", () => {
	it("lists keys in the schema-1 order", () => {
		const payload = buildPayload({ day: "2026-12-02", installId: "id-1", runtime: makeRuntime(), counts: makeCounts() });
		expect(Object.keys(payload)).toEqual(SCHEMA_1_KEYS);
	});

	it("carries the envelope, runtime facts and counts through", () => {
		const counts = makeCounts();
		const payload = buildPayload({ day: "2026-12-02", installId: "id-1", runtime: makeRuntime(), counts });
		expect(payload).toMatchObject({ schema: 1, installId: "id-1", day: "2026-12-02", aidemdVersion: "0.26.0", launch: "global", os: "win32", node: 22, sessions: 3 });
		expect(payload.qa).toEqual(counts.qa);
	});

	it("drops an extra property planted on counts", () => {
		const counts = { ...makeCounts(), leaked: "secret" } as UsageCounts;
		const payload = buildPayload({ day: "2026-12-02", installId: "id-1", runtime: makeRuntime(), counts });
		expect(payload).not.toHaveProperty("leaked");
		expect(Object.keys(payload)).toEqual(SCHEMA_1_KEYS);
	});

	it("drops an extra property planted on runtime", () => {
		const runtime = { ...makeRuntime(), hostname: "my-box" } as RuntimeFacts;
		const payload = buildPayload({ day: "2026-12-02", installId: "id-1", runtime, counts: makeCounts() });
		expect(payload).not.toHaveProperty("hostname");
		expect(Object.keys(payload)).toEqual(SCHEMA_1_KEYS);
	});

	it("passes a null install id through for the status preview", () => {
		const payload = buildPayload({ day: "2026-12-02", installId: null, runtime: makeRuntime(), counts: makeCounts() });
		expect(payload.installId).toBeNull();
	});

	it("serializes with no key outside the schema-1 list", () => {
		const counts = { ...makeCounts(), leaked: 1 } as UsageCounts;
		const runtime = { ...makeRuntime(), execPath: "/usr/bin/node" } as RuntimeFacts;
		const parsed = JSON.parse(JSON.stringify(buildPayload({ day: "2026-12-02", installId: "id-1", runtime, counts })));
		expect(Object.keys(parsed)).toEqual(SCHEMA_1_KEYS);
	});
});
