import { describe, expect, it } from "vitest";
import buildRoadmap from "@/service/observer/kanban/roadmap/read/buildRoadmap/index.js";
import deriveBlocks from "@/service/observer/kanban/roadmap/read/deriveBlocks/index.js";
import type { BoardTask, EpicEntry, ParsedRoadmap } from "@/service/observer/kanban/types/index.js";

type ReadableTask = Extract<BoardTask, { state: "readable" }>;

/** A readable task with the given overrides. */
function makeTask(slug: string, overrides: Partial<ReadableTask> = {}): BoardTask {
	return { state: "readable", slug, column: "todo", title: slug, priority: "p2", tags: [], inSession: false, ...overrides };
}

/** A readable epic entry with the given overrides. */
function makeEpic(slug: string, overrides: Partial<Extract<EpicEntry, { state: "readable" }>> = {}): EpicEntry {
	return { state: "readable", slug, title: slug, status: "open", done: 0, total: 0, ...overrides };
}

/** Builds the roadmap, deriving blocks from the tasks as the read does. */
function build({ parsed, tasks, epics = [] }: { parsed: ParsedRoadmap; tasks: BoardTask[]; epics?: EpicEntry[] }) {
	return buildRoadmap({ parsed, tasks, epics, blocks: deriveBlocks(tasks) });
}

describe("buildRoadmap", () => {
	it("ranks entries by list position and lists archived tasks as their task", () => {
		const tasks = [makeTask("a", { column: "archive" }), makeTask("b", { column: "done" }), makeTask("c")];
		const roadmap = build({
			parsed: { sections: [{ epicSlug: "auth", entries: ["a", "b", "c"] }], unplanned: [] },
			tasks,
			epics: [makeEpic("auth", { done: 2, total: 3 })],
		});

		expect(roadmap.sections).toHaveLength(1);
		expect(roadmap.sections[0]!.ranked).toBe(true);
		expect(roadmap.sections[0]!.epic).toMatchObject({ slug: "auth", done: 2, total: 3 });
		expect(roadmap.sections[0]!.entries.map((entry) => [entry.rank, entry.kind === "task" ? entry.task.column : "missing"])).toEqual([
			[1, "archive"],
			[2, "done"],
			[3, "todo"],
		]);
		expect(roadmap.sections[0]!.unranked).toEqual([]);
	});

	it("marks a task ranked above its blocker and records what it blocks", () => {
		const tasks = [makeTask("export-csv", { blockedBy: ["schema-v2"], epic: "data" }), makeTask("schema-v2", { epic: "data" })];
		const roadmap = build({
			parsed: { sections: [{ epicSlug: "data", entries: ["export-csv", "schema-v2"] }], unplanned: [] },
			tasks,
			epics: [makeEpic("data")],
		});

		const [first, second] = roadmap.sections[0]!.entries;
		expect(first).toMatchObject({ kind: "task", rank: 1, aboveBlockers: ["schema-v2"], blocks: [] });
		expect(first!.kind === "task" && first!.task.marks).toEqual(["above-blocker"]);
		expect(second).toMatchObject({ kind: "task", rank: 2, aboveBlockers: [], blocks: ["export-csv"] });
	});

	it("does not mark a task whose blocker is ranked before it or outside the list", () => {
		const tasks = [makeTask("a"), makeTask("b", { blockedBy: ["a", "elsewhere"] })];
		const roadmap = build({ parsed: { sections: [{ epicSlug: "x", entries: ["a", "b"] }], unplanned: [] }, tasks });

		expect(roadmap.sections[0]!.entries[1]).toMatchObject({ aboveBlockers: [] });
	});

	it("turns a dangling link into a missing entry", () => {
		const roadmap = build({ parsed: { sections: [{ epicSlug: "x", entries: ["ghost"] }], unplanned: [] }, tasks: [] });

		expect(roadmap.sections[0]!.entries).toEqual([{ kind: "missing", rank: 1, slug: "ghost" }]);
	});

	it("keeps a repeated slug at its first position, marked duplicated", () => {
		const roadmap = build({
			parsed: { sections: [{ epicSlug: "x", entries: ["a", "b", "a"] }], unplanned: [] },
			tasks: [makeTask("a"), makeTask("b")],
		});

		const entries = roadmap.sections[0]!.entries;
		expect(entries.map((entry) => [entry.kind, entry.rank])).toEqual([
			["task", 1],
			["task", 2],
		]);
		expect(entries[0]!.kind === "task" && entries[0]!.task.marks).toEqual(["duplicated"]);
		expect(entries[1]!.kind === "task" && entries[1]!.task.marks).toBeUndefined();
	});

	it("reports a section whose epic has no note with a missing epic", () => {
		const roadmap = build({ parsed: { sections: [{ epicSlug: "Billing", entries: [] }], unplanned: [] }, tasks: [] });

		expect(roadmap.sections[0]!.epic).toEqual({ state: "missing", slug: "Billing" });
	});

	it("lists epic tasks the roadmap omits as unranked, archived ones excepted", () => {
		const tasks = [
			makeTask("listed", { epic: "auth" }),
			makeTask("loose", { epic: "auth" }),
			makeTask("old", { epic: "auth", column: "archive" }),
			makeTask("finished", { epic: "auth", column: "done" }),
		];
		const roadmap = build({
			parsed: { sections: [{ epicSlug: "auth", entries: ["listed"] }], unplanned: [] },
			tasks,
			epics: [makeEpic("auth")],
		});

		expect(roadmap.sections[0]!.unranked.map((task) => [task.slug, task.marks])).toEqual([
			["loose", ["unranked"]],
			["finished", ["unranked"]],
		]);
	});

	it("appends an open epic with no section, not a done one, as an unranked section", () => {
		const roadmap = build({
			parsed: { sections: [], unplanned: [] },
			tasks: [makeTask("t", { epic: "later" })],
			epics: [
				makeEpic("later"),
				makeEpic("finished", { status: "done" }),
				{ state: "unreadable", slug: "broken", reason: "no frontmatter", done: 0, total: 0 },
				makeEpic("mystery", { status: "unknown" }),
			],
		});

		expect(roadmap.sections.map((section) => [section.epic.slug, section.ranked, section.entries])).toEqual([
			["later", false, []],
			["mystery", false, []],
		]);
		expect(roadmap.sections[0]!.unranked.map((task) => task.slug)).toEqual(["t"]);
	});

	it("resolves the Unplanned list and lists epic-less tasks absent from it as unranked", () => {
		const tasks = [
			makeTask("misc"),
			makeTask("stray"),
			makeTask("archived-stray", { column: "archive" }),
			makeTask("belongs", { epic: "auth" }),
		];
		const roadmap = build({ parsed: { sections: [], unplanned: ["misc"] }, tasks });

		expect(roadmap.unplanned).toMatchObject([{ kind: "task", rank: 1, task: { slug: "misc" } }]);
		expect(roadmap.unrankedUnplanned.map((task) => [task.slug, task.marks])).toEqual([["stray", ["unranked"]]]);
	});

	it("shows a task where the roadmap lists it whatever its own epic says, and unranks it nowhere", () => {
		const tasks = [makeTask("moved", { epic: "b" })];
		const roadmap = build({
			parsed: { sections: [{ epicSlug: "a", entries: ["moved"] }, { epicSlug: "b", entries: [] }], unplanned: [] },
			tasks,
			epics: [makeEpic("a"), makeEpic("b")],
		});

		expect(roadmap.sections[0]!.entries).toMatchObject([{ kind: "task", task: { slug: "moved", epic: "b" } }]);
		expect(roadmap.sections[1]!.unranked).toEqual([]);
	});

	it("gives a task of an epic with two sections to the first only", () => {
		const roadmap = build({
			parsed: { sections: [{ epicSlug: "a", entries: [] }, { epicSlug: "a", entries: [] }], unplanned: [] },
			tasks: [makeTask("t", { epic: "a" })],
		});

		expect(roadmap.sections.map((section) => section.unranked.length)).toEqual([1, 0]);
	});
});
