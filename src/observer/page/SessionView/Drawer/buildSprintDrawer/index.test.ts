import { describe, expect, it } from "vitest";
import type { AvailableSprint, SprintGroup, SprintResult, SprintTask, TaskFolderId } from "@/types/index.js";
import buildSprintDrawer from "./index.js";

function task(slug: string, column: TaskFolderId, epic?: string): SprintTask {
	return { task: { state: "readable", slug, column, title: slug.toUpperCase(), priority: "p2", tags: [], inSession: false, epic }, blockers: [] };
}

function epicGroup(slug: string, title: string, tasks: SprintTask[]): SprintGroup {
	return { epic: { state: "readable", slug, title, status: "unknown", done: 0, total: tasks.length, derived: "in-progress" }, tasks };
}

const GROUPS: SprintGroup[] = [
	epicGroup("auth", "Authentication", [task("a1", "done", "auth"), task("a2", "todo", "auth"), task("a3", "archive", "auth")]),
	{ epic: { state: "unreadable", slug: "billing", reason: "bad note", done: 0, total: 1, derived: "backlog" }, tasks: [task("b1", "in-progress", "billing")] },
	{ epic: null, tasks: [task("n1", "todo")] },
];

function available(overrides: Partial<AvailableSprint> = {}): AvailableSprint {
	return {
		state: "available",
		kanbanTag: "demo",
		sprint: { name: "s4", goal: "Ship sign-in", start: "2026-12-01", end: "2026-12-14", status: "active" },
		groups: GROUPS,
		...overrides,
	};
}

const build = (result: SprintResult, epic: string | null | undefined = undefined) => buildSprintDrawer({ result, name: "s4", epic });

describe("buildSprintDrawer", () => {
	it("is a Sprint named by the sprint, with a Sprint block of status, dates and goal", () => {
		const drawer = build(available());
		expect(drawer).toMatchObject({ kind: "Sprint", title: "s4", titleMono: false, meta: null });
		expect(drawer.blocks[0]).toEqual({
			heading: "Sprint",
			icon: "flag",
			badge: null,
			type: "kv",
			rows: [
				{ key: "Status", value: "Active", mono: false },
				{ key: "Dates", value: "1 Dec – 14 Dec", mono: false },
				{ key: "Goal", value: "Ship sign-in", mono: false },
			],
		});
	});

	it("words an unknown status and leaves out the dates and goal a sprint does not have", () => {
		const drawer = build(available({ sprint: { name: "s4", status: "unknown" }, groups: [] }));
		expect(drawer.blocks[0]).toMatchObject({ type: "kv", rows: [{ key: "Status", value: "Unknown status" }] });
		expect(drawer.blocks[0]).toHaveProperty("rows.length", 1);
	});

	it("adds a Note row with the reason for a sprint note that could not be read", () => {
		const drawer = build(available({ sprint: { name: "s4", status: "unknown", unreadable: "bad frontmatter" } }));
		expect(drawer.blocks[0]).toMatchObject({ rows: [{ key: "Status" }, { key: "Note", value: "bad frontmatter", mono: false }] });
	});

	it("draws one tasks block per group, headed by the epic's title, its slug when unreadable and No epic for none", () => {
		const drawer = build(available());
		expect(drawer.blocks.slice(1).map((block) => block.heading)).toEqual(["Authentication", "billing", "No epic"]);
		expect(drawer.blocks.slice(1).every((block) => block.type === "tasks")).toBe(true);
	});

	it("shows the slug of an epic with no note on its task under No epic, and no epic badge under an epic's own heading", () => {
		const result = available({
			groups: [epicGroup("auth", "Authentication", [task("a2", "todo", "auth")]), { epic: null, tasks: [task("n1", "todo"), task("n2", "todo", "gone-epic")] }],
		});
		const drawer = build(result);
		const lists = drawer.blocks.slice(1).map((block) => (block.type === "tasks" ? block.items.map((item) => item.row.epic) : []));
		expect(lists).toEqual([[null], [null, "gone-epic"]]);
	});

	it("counts the done and archived tasks of the group in its badge", () => {
		const drawer = build(available());
		expect(drawer.blocks.slice(1).map((block) => block.badge)).toEqual([
			{ text: "2/3", tone: "outline" },
			{ text: "0/1", tone: "outline" },
			{ text: "0/1", tone: "outline" },
		]);
	});

	it("lists the clicked epic first, the rest in the read's order, and No epic last", () => {
		expect(build(available(), "billing").blocks.slice(1).map((block) => block.heading)).toEqual(["billing", "Authentication", "No epic"]);
		expect(build(available(), null).blocks.slice(1).map((block) => block.heading)).toEqual(["No epic", "Authentication", "billing"]);
		expect(build(available(), undefined).blocks.slice(1).map((block) => block.heading)).toEqual(["Authentication", "billing", "No epic"]);
	});

	it("gives each task row its folder label as state", () => {
		const block = build(available()).blocks[1];
		expect(block).toMatchObject({ type: "tasks", items: [{ state: "Done" }, { state: "Todo" }, { state: "Archived" }] });
	});

	it("keeps the Sprint block and adds one calm line for a sprint no task names", () => {
		const drawer = build(available({ groups: [] }));
		expect(drawer.blocks).toHaveLength(2);
		expect(drawer.blocks[1]).toMatchObject({ heading: "Sprint", type: "text", paras: ["No task names this sprint yet."] });
	});

	it("is one calm text block for a sprint with no note", () => {
		expect(build({ state: "not-found", name: "s4" })).toMatchObject({ kind: "Sprint", title: "s4", blocks: [{ type: "text", paras: ["No sprint note is named s4."] }] });
	});

	it("is one calm text block with the reason for a refused read", () => {
		const drawer = build({ state: "refused", name: "../x", detail: "the name is not a single folder name" });
		expect(drawer.blocks).toEqual([{ heading: "Sprint", icon: "flag", badge: null, type: "text", paras: ["This sprint cannot be shown: the name is not a single folder name"] }]);
	});

	it("words an unavailable board's detail and hint", () => {
		const drawer = build({ state: "unavailable", reason: "no-kanban-tag", detail: "no session has reported a kanban tag", hint: "Run the tools once." });
		expect(drawer.blocks).toEqual([{ heading: "Sprint", icon: "flag", badge: null, type: "text", paras: ["No session has reported a kanban tag. Run the tools once."] }]);
	});
});
