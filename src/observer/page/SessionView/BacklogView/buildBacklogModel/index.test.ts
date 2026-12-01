import { describe, expect, it } from "vitest";
import type { AvailableBacklog, BacklogOtherSprint, BoardTask, TaskFolderId } from "@/types/index.js";
import type { BacklogViewState } from "@/observer/page/types/index.js";
import buildBacklogModel from "./index.js";

const ALL: BacklogViewState = { epics: [], sort: "created" };

function task({
	slug,
	epic,
	column = "backlog",
	priority = "p1",
	updated,
	marks,
}: {
	slug: string;
	epic?: string;
	column?: TaskFolderId;
	priority?: "p0" | "p1" | "p2" | "p3";
	updated?: string;
	marks?: Extract<BoardTask, { state: "readable" }>["marks"];
}): BoardTask {
	return {
		state: "readable",
		slug,
		column,
		title: `Title of ${slug}`,
		priority,
		tags: [],
		inSession: false,
		...(epic === undefined ? {} : { epic }),
		...(updated === undefined ? {} : { updated }),
		...(marks === undefined ? {} : { marks }),
	};
}

function backlog(overrides: Partial<AvailableBacklog> = {}): AvailableBacklog {
	return { state: "available", kanbanTag: "proj", groups: [], otherSprints: [], unassigned: [], unreadableSprints: [], epicOptions: [], ...overrides };
}

function other(name: string, reason: BacklogOtherSprint["reason"], tasks: BoardTask[] = []): BacklogOtherSprint {
	return { name, reason, tasks };
}

describe("buildBacklogModel", () => {
	it("keeps the sprints in result order with their badge, dates, goal and count, then Unassigned", () => {
		const model = buildBacklogModel({
			result: backlog({
				groups: [
					{ sprint: { name: "s2", goal: "Ship it", start: "2026-11-23", end: "2026-12-06", status: "active" }, tasks: [task({ slug: "a", column: "todo" }), task({ slug: "b", column: "in-review" })] },
					{ sprint: { name: "s3", status: "planned" }, tasks: [task({ slug: "c" })] },
				],
			}),
			view: ALL,
		});
		expect(model.groups.map((group) => [group.heading, group.badge, group.dates, group.goal, group.countLine])).toEqual([
			["s2", "Active", "23 Nov – 6 Dec", "Ship it", "2 tasks"],
			["s3", "Planned", null, null, "1 task"],
			["Unassigned", null, null, null, "0 tasks"],
		]);
		expect(model.groups[0]?.sprint).toBe("s2");
		expect(model.groups[2]?.sprint).toBeNull();
	});

	it("lists column and backlog rows of an active group, each with its folder word", () => {
		const model = buildBacklogModel({
			result: backlog({
				groups: [
					{
						sprint: { name: "s2", status: "active" },
						tasks: [task({ slug: "a", column: "todo" }), task({ slug: "b", column: "in-progress" }), task({ slug: "c", column: "in-review" }), task({ slug: "d", column: "done" }), task({ slug: "e", column: "backlog" })],
					},
				],
			}),
			view: ALL,
		});
		expect(model.groups[0]?.rows.map((item) => [item.row.slug, item.state])).toEqual([
			["a", "Todo"],
			["b", "In Progress"],
			["c", "In Review"],
			["d", "Done"],
			["e", "Backlog"],
		]);
	});

	it("badges two active sprints both Active", () => {
		const model = buildBacklogModel({
			result: backlog({
				groups: [
					{ sprint: { name: "s1", status: "active" }, tasks: [] },
					{ sprint: { name: "s2", status: "active" }, tasks: [] },
				],
			}),
			view: ALL,
		});
		expect(model.groups.slice(0, 2).map((group) => group.badge)).toEqual(["Active", "Active"]);
	});

	it("puts every other sprint after the planned ones and before Unassigned with its own badge", () => {
		const model = buildBacklogModel({
			result: backlog({
				groups: [{ sprint: { name: "s2", status: "planned" }, tasks: [] }],
				otherSprints: [
					other("s0", "closed", [task({ slug: "old", column: "done" })]),
					other("ghost", "missing", [task({ slug: "x" })]),
					other("odd", "unknown-status", [task({ slug: "y" })]),
					other("broken", "unreadable", [task({ slug: "z" })]),
				],
				unreadableSprints: [{ name: "broken", reason: "bad dates" }],
				unassigned: [task({ slug: "u" })],
			}),
			view: ALL,
		});
		expect(model.groups.map((group) => [group.heading, group.badge])).toEqual([
			["s2", "Planned"],
			["s0", "Closed"],
			["ghost", "No such sprint"],
			["odd", "Unknown status"],
			["broken", "bad dates"],
			["Unassigned", null],
		]);
		expect(model.groups[1]?.rows[0]?.state).toBe("Done");
		expect(new Set(model.groups.map((group) => group.key)).size).toBe(6);
	});

	it("keeps unreadable notes in Unassigned, marked and with their folder word", () => {
		const broken: BoardTask = { state: "unreadable", slug: "broken", column: "todo", reason: "bad YAML", inSession: false };
		const model = buildBacklogModel({ result: backlog({ unassigned: [broken] }), view: ALL });
		expect(model.groups[0]?.rows[0]).toEqual({ row: { slug: "broken", title: "broken", priority: null, epic: null, chips: [], unreadable: "bad YAML", sprint: null }, state: "Todo" });
	});

	it("builds rows with slug, title, priority, epic and the marks as chips", () => {
		const model = buildBacklogModel({ result: backlog({ unassigned: [task({ slug: "a", epic: "auth", marks: ["duplicated", "unknown-epic"] })] }), view: ALL });
		expect(model.groups[0]?.rows[0]?.row).toEqual({ slug: "a", title: "Title of a", priority: "p1", epic: "auth", chips: ["Duplicate", "Unknown epic"], unreadable: null, sprint: null });
	});

	it("gives each unreadable sprint note one line", () => {
		const model = buildBacklogModel({ result: backlog({ unreadableSprints: [{ name: "s1", reason: "no frontmatter" }, { name: "s9", reason: "bad dates" }] }), view: ALL });
		expect(model.unreadable).toEqual(["s1: no frontmatter", "s9: bad dates"]);
	});

	it("yields Unassigned alone for a board with no sprints", () => {
		const model = buildBacklogModel({ result: backlog({ unassigned: [task({ slug: "a", column: "todo" })] }), view: ALL });
		expect(model.groups.map((group) => group.heading)).toEqual(["Unassigned"]);
		expect(model.groups[0]?.rows[0]?.state).toBe("Todo");
	});

	describe("the epic filter", () => {
		const unreadableTask: BoardTask = { state: "unreadable", slug: "f", column: "todo", reason: "bad", inSession: false };
		const result = backlog({
			epicOptions: [
				{ slug: "auth", title: "Authentication" },
				{ slug: "billing", title: "Billing" },
			],
			groups: [{ sprint: { name: "s2", status: "active" }, tasks: [task({ slug: "a", epic: "auth" }), task({ slug: "b", epic: "billing" }), task({ slug: "c" })] }],
			otherSprints: [other("s0", "closed", [task({ slug: "d", epic: "auth", column: "done" })])],
			unassigned: [task({ slug: "e", epic: "gone", marks: ["unknown-epic"] }), unreadableTask, task({ slug: "g", epic: "auth" })],
		});
		const slugs = (epics: string[]) => buildBacklogModel({ result, view: { epics, sort: "created" } }).groups.map((group) => group.rows.map((item) => item.row.slug));

		it("shows everything when nothing is chosen, with nothing hidden", () => {
			expect(slugs([])).toEqual([["a", "b", "c"], ["d"], ["e", "f", "g"]]);
			expect(buildBacklogModel({ result, view: ALL }).hidden).toBe(0);
		});

		it("matches by the task's epic across every group and counts what it hides", () => {
			expect(slugs(["auth"])).toEqual([["a"], ["d"], ["g"]]);
			expect(buildBacklogModel({ result, view: { epics: ["auth"], sort: "created" } }).hidden).toBe(4);
		});

		it("takes no epic, an epic no note describes and unreadable rows under the empty choice", () => {
			expect(slugs([""])).toEqual([["c"], [], ["e", "f"]]);
		});

		it("combines several choices", () => {
			expect(slugs(["billing", ""])).toEqual([["b", "c"], [], ["e", "f"]]);
		});

		it("keeps every group's real count, filter or not, and its heading", () => {
			const model = buildBacklogModel({ result, view: { epics: ["billing"], sort: "created" } });
			expect(model.groups.map((group) => [group.heading, group.countLine])).toEqual([
				["s2", "3 tasks"],
				["s0", "1 task"],
				["Unassigned", "3 tasks"],
			]);
		});

		it("drops a choice whose option left the read, so a vanished epic does not hide everything", () => {
			expect(slugs(["vanished"])).toEqual([["a", "b", "c"], ["d"], ["e", "f", "g"]]);
			expect(slugs(["vanished", "billing"])).toEqual([["b"], [], []]);
		});

		it("offers the read's epics for the menu", () => {
			expect(buildBacklogModel({ result, view: ALL }).epicOptions).toEqual(result.epicOptions);
		});
	});

	describe("the sort", () => {
		const result = backlog({
			unassigned: [task({ slug: "z", priority: "p2", updated: "2026-11-01" }), task({ slug: "y", priority: "p0" }), task({ slug: "x", priority: "p2", updated: "2026-11-20" }), task({ slug: "w", priority: "p2", updated: "2026-11-20" })],
		});
		const order = (sort: BacklogViewState["sort"]) => buildBacklogModel({ result, view: { epics: [], sort } }).groups[0]?.rows.map((item) => item.row.slug);

		it("keeps the read's order for created", () => {
			expect(order("created")).toEqual(["z", "y", "x", "w"]);
		});

		it("orders by priority, then newest updated, then slug", () => {
			expect(order("priority")).toEqual(["y", "w", "x", "z"]);
		});
	});
});
