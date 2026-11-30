import { describe, expect, it } from "vitest";
import type { AvailableEpics, BoardTask, EpicEntry } from "@/types/index.js";
import buildEpicsModel from "./index.js";

function epic(overrides: Partial<Extract<EpicEntry, { state: "readable" }>> = {}): EpicEntry {
	return { state: "readable", slug: "auth", title: "Auth", status: "open", done: 1, total: 4, ...overrides };
}

function epics(overrides: Partial<AvailableEpics> = {}): AvailableEpics {
	return { state: "available", kanbanTag: "proj", epics: [], unknownEpic: [], ...overrides };
}

describe("buildEpicsModel", () => {
	it("words a readable epic's title, goal, status, target and progress", () => {
		const model = buildEpicsModel({ result: epics({ epics: [epic({ goal: "Sign in", target: "2026-12-31" })] }) });
		expect(model.rows).toEqual([{ kind: "epic", slug: "auth", title: "Auth", goal: "Sign in", status: "Open", target: "Target 2026-12-31", progress: "1/4 done" }]);
	});

	it("leaves goal and target null when the note has none", () => {
		const [row] = buildEpicsModel({ result: epics({ epics: [epic()] }) }).rows;
		expect(row).toMatchObject({ goal: null, target: null });
	});

	it.each([
		["open", "Open"],
		["done", "Done"],
		["unknown", "Unknown status"],
	] as const)("words status %s as %s", (status, word) => {
		const [row] = buildEpicsModel({ result: epics({ epics: [epic({ status })] }) }).rows;
		expect(row).toMatchObject({ status: word });
	});

	it("keeps an unreadable epic as a row with its reason, in order", () => {
		const unreadable: EpicEntry = { state: "unreadable", slug: "bad", reason: "no frontmatter", done: 0, total: 0 };
		const model = buildEpicsModel({ result: epics({ epics: [epic(), unreadable] }) });
		expect(model.rows.map((row) => row.slug)).toEqual(["auth", "bad"]);
		expect(model.rows[1]).toEqual({ kind: "unreadable", slug: "bad", reason: "no frontmatter" });
	});

	it("lists the tasks naming an unknown epic, empty when none", () => {
		const orphan: BoardTask = { state: "readable", slug: "t", column: "todo", title: "T", priority: "p2", tags: [], inSession: false, epic: "ghost", marks: ["unknown-epic"] };
		expect(buildEpicsModel({ result: epics({ unknownEpic: [orphan] }) }).unknownEpic).toEqual([
			{ slug: "t", title: "T", priority: "p2", epic: "ghost", chips: ["Unknown epic"], unreadable: null },
		]);
		expect(buildEpicsModel({ result: epics() }).unknownEpic).toEqual([]);
	});
});
