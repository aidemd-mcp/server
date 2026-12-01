import { describe, expect, it } from "vitest";
import resolveSpan from "@/service/observer/kanban/shared/resolveSpan/index.js";
import type { SprintNote } from "@/service/observer/kanban/types/index.js";

/** A readable sprint note with the given dates. */
function makeSprint(overrides: Partial<Extract<SprintNote, { state: "readable" }>> = {}): SprintNote {
	return { state: "readable", name: "s1", status: "planned", ...overrides };
}

describe("resolveSpan", () => {
	it.each([
		["valid", "2026-03-01", "2026-03-14", { start: "2026-03-01", end: "2026-03-14" }],
		["one day", "2026-03-01", "2026-03-01", { start: "2026-03-01", end: "2026-03-01" }],
		["leap day", "2028-02-29", "2028-03-01", { start: "2028-02-29", end: "2028-03-01" }],
		["missing end", "2026-03-01", undefined, null],
		["missing start", undefined, "2026-03-14", null],
		["impossible date", "2026-02-30", "2026-03-14", null],
		["non-leap leap day", "2026-02-29", "2026-03-14", null],
		["time stamp", "2026-03-01T10:00:00Z", "2026-03-14", null],
		["reversed", "2026-03-14", "2026-03-01", null],
	])("%s", (_label, start, end, expected) => {
		const note = makeSprint({ ...(start !== undefined ? { start } : {}), ...(end !== undefined ? { end } : {}) });
		expect(resolveSpan(note)).toEqual(expected);
	});

	it("gives an unreadable note no span", () => {
		expect(resolveSpan({ state: "unreadable", name: "s1", reason: "no frontmatter" })).toBeNull();
	});

	it.each(["planned", "active", "closed", "unknown"] as const)("counts a %s sprint", (status) => {
		expect(resolveSpan(makeSprint({ status, start: "2026-03-01", end: "2026-03-02" }))).toEqual({ start: "2026-03-01", end: "2026-03-02" });
	});
});
