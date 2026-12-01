import { describe, expect, it } from "vitest";
import type { AvailableEpics, BoardTask, EpicWithTasks } from "@/types/index.js";
import buildEpicsModel from "./index.js";

function task(overrides: Partial<Extract<BoardTask, { state: "readable" }>> = {}): BoardTask {
	return { state: "readable", slug: "t", column: "todo", title: "T", priority: "p2", tags: [], inSession: false, ...overrides };
}

function epic(overrides: Partial<Extract<EpicWithTasks, { state: "readable" }>> = {}): EpicWithTasks {
	return { state: "readable", slug: "auth", title: "Auth", status: "open", derived: "backlog", done: 1, total: 4, tasks: [], ...overrides };
}

function epics(overrides: Partial<AvailableEpics> = {}): AvailableEpics {
	return { state: "available", kanbanTag: "proj", epics: [], unknownEpic: [], ...overrides };
}

describe("buildEpicsModel", () => {
	it("words a readable epic's title, goal, derived status, target and progress", () => {
		const model = buildEpicsModel({ result: epics({ epics: [epic({ goal: "Sign in", target: "2026-12-31" })] }) });
		expect(model.rows).toEqual([
			{ kind: "epic", slug: "auth", title: "Auth", goal: "Sign in", status: "Backlog", noteChip: null, target: "Target 2026-12-31", progress: "1/4 done", items: [] },
		]);
	});

	it("leaves goal and target null when the note has none", () => {
		const [row] = buildEpicsModel({ result: epics({ epics: [epic()] }) }).rows;
		expect(row).toMatchObject({ goal: null, target: null });
	});

	it.each([
		["backlog", "Backlog"],
		["in-progress", "In Progress"],
		["done", "Done"],
	] as const)("words the derived status %s as %s", (derived, word) => {
		const [row] = buildEpicsModel({ result: epics({ epics: [epic({ derived })] }) }).rows;
		expect(row).toMatchObject({ status: word, noteChip: null });
	});

	it("lists a done epic like any other", () => {
		const model = buildEpicsModel({ result: epics({ epics: [epic({ status: "done", derived: "done", done: 4 }), epic({ slug: "b", title: "B" })] }) });
		expect(model.rows.map((row) => row.slug)).toEqual(["auth", "b"]);
	});

	it("adds the chip Unknown status in note when the note's own status is unknown, whatever the derived one", () => {
		const [row] = buildEpicsModel({ result: epics({ epics: [epic({ status: "unknown", derived: "in-progress" })] }) }).rows;
		expect(row).toMatchObject({ status: "In Progress", noteChip: "Unknown status in note" });
	});

	it("gives each task its folder label, its sprint text and no epic badge, in the read's order", () => {
		const tasks = [
			task({ slug: "a", column: "in-progress", sprint: "s1", epic: "auth" }),
			task({ slug: "b", column: "backlog", epic: "auth" }),
			task({ slug: "c", column: "archive", sprint: "gone", epic: "auth", marks: ["unknown-sprint"] }),
		];
		const [row] = buildEpicsModel({ result: epics({ epics: [epic({ tasks })] }) }).rows;
		if (row?.kind !== "epic") throw new Error("expected a readable epic");
		expect(row.items.map((item) => [item.row.slug, item.state, item.row.sprint, item.row.epic])).toEqual([
			["a", "In Progress", "s1", null],
			["b", "Backlog", "No sprint", null],
			["c", "Archived", "gone (no such sprint)", null],
		]);
	});

	it("drops the Unknown sprint chip but keeps the other marks", () => {
		const marked = task({ sprint: "gone", marks: ["unknown-sprint", "duplicated"] });
		const [row] = buildEpicsModel({ result: epics({ epics: [epic({ tasks: [marked] })] }) }).rows;
		if (row?.kind !== "epic") throw new Error("expected a readable epic");
		expect(row.items[0]?.row.chips).toEqual(["Duplicate"]);
	});

	it("keeps an unreadable epic as a row with its reason, progress and tasks, in order", () => {
		const unreadable: EpicWithTasks = { state: "unreadable", slug: "bad", reason: "no frontmatter", done: 0, total: 1, derived: "backlog", tasks: [task({ slug: "x" })] };
		const model = buildEpicsModel({ result: epics({ epics: [epic(), unreadable] }) });
		expect(model.rows.map((row) => row.slug)).toEqual(["auth", "bad"]);
		expect(model.rows[1]).toEqual({
			kind: "unreadable",
			slug: "bad",
			reason: "no frontmatter",
			progress: "0/1 done",
			items: [{ row: { slug: "x", title: "T", priority: "p2", epic: null, chips: [], unreadable: null, sprint: "No sprint" }, state: "Todo" }],
		});
	});

	it("lists an unreadable task of an epic with its reason", () => {
		const broken: BoardTask = { state: "unreadable", slug: "u", column: "todo", reason: "bad yaml", inSession: false };
		const [row] = buildEpicsModel({ result: epics({ epics: [epic({ tasks: [broken] })] }) }).rows;
		if (row?.kind !== "epic") throw new Error("expected a readable epic");
		expect(row.items[0]).toMatchObject({ state: "Todo", row: { slug: "u", unreadable: "bad yaml", sprint: "No sprint" } });
	});

	it("lists the tasks naming an unknown epic with their folder labels, empty when none", () => {
		const orphan = task({ slug: "t", epic: "ghost", marks: ["unknown-epic"] });
		expect(buildEpicsModel({ result: epics({ unknownEpic: [orphan] }) }).unknownEpic).toEqual([
			{ row: { slug: "t", title: "T", priority: "p2", epic: "ghost", chips: ["Unknown epic"], unreadable: null, sprint: null }, state: "Todo" },
		]);
		expect(buildEpicsModel({ result: epics() }).unknownEpic).toEqual([]);
	});

	it("gives no rows for a board with no epics", () => {
		expect(buildEpicsModel({ result: epics() })).toEqual({ rows: [], unknownEpic: [] });
	});
});
