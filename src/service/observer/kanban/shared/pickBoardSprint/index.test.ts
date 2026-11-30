import { describe, expect, it } from "vitest";
import pickBoardSprint from "@/service/observer/kanban/shared/pickBoardSprint/index.js";
import type { SprintNote } from "@/service/observer/kanban/types/index.js";

/** Builds a readable sprint note; every field but the name is optional. */
function sprint(fields: Partial<Extract<SprintNote, { state: "readable" }>> & { name: string }): SprintNote {
	return { state: "readable", status: "unknown", ...fields };
}

describe("pickBoardSprint", () => {
	it("returns the one active sprint with its goal and dates", () => {
		const picked = pickBoardSprint([
			sprint({ name: "s3", status: "closed" }),
			sprint({ name: "s4", status: "active", goal: "Ship", start: "2026-11-23", end: "2026-12-06" }),
		]);

		expect(picked).toEqual({ state: "active", sprint: { name: "s4", goal: "Ship", start: "2026-11-23", end: "2026-12-06" } });
	});

	it("is none with next null when nothing is active or planned", () => {
		expect(pickBoardSprint([sprint({ name: "s3", status: "closed" })])).toEqual({ state: "none", next: null });
		expect(pickBoardSprint([])).toEqual({ state: "none", next: null });
	});

	it("is none with the first planned sprint by start", () => {
		const picked = pickBoardSprint([
			sprint({ name: "s9", status: "planned" }),
			sprint({ name: "s6", status: "planned", start: "2026-12-20" }),
			sprint({ name: "s5", status: "planned", start: "2026-12-07" }),
		]);

		expect(picked).toEqual({ state: "none", next: { name: "s5", start: "2026-12-07" } });
	});

	it("breaks a start tie by name and puts a missing start after a dated one", () => {
		expect(
			pickBoardSprint([
				sprint({ name: "b", status: "planned", start: "2026-12-07" }),
				sprint({ name: "a", status: "planned", start: "2026-12-07" }),
			]),
		).toEqual({ state: "none", next: { name: "a", start: "2026-12-07" } });
		expect(
			pickBoardSprint([sprint({ name: "a", status: "planned" }), sprint({ name: "z", status: "planned", start: "2027-01-01" })]),
		).toEqual({ state: "none", next: { name: "z", start: "2027-01-01" } });
	});

	it("is a conflict listing every active sprint by name", () => {
		const picked = pickBoardSprint([sprint({ name: "s5", status: "active" }), sprint({ name: "s4", status: "active" })]);

		expect(picked).toEqual({ state: "conflict", active: [{ name: "s4" }, { name: "s5" }] });
	});

	it("ignores unreadable notes and unknown statuses", () => {
		const picked = pickBoardSprint([
			{ state: "unreadable", name: "s1", reason: "no frontmatter" },
			sprint({ name: "s2", status: "unknown" }),
			sprint({ name: "s4", status: "active" }),
		]);

		expect(picked).toEqual({ state: "active", sprint: { name: "s4" } });
	});
});
