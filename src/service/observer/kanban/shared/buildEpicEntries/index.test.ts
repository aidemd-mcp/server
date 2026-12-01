import { describe, expect, it } from "vitest";
import buildEpicEntries from "@/service/observer/kanban/shared/buildEpicEntries/index.js";
import type { BoardTask, DerivedEpicStatus, EpicNote, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** A readable epic note. */
function makeEpic(slug: string, overrides: Partial<Extract<EpicNote, { state: "readable" }>> = {}): EpicNote {
	return { state: "readable", slug, title: slug, status: "open", ...overrides };
}

/** A readable task in `column` naming `epic` (none when omitted). */
function makeTask(slug: string, column: TaskFolderId, epic?: string): BoardTask {
	return { state: "readable", slug, column, title: slug, priority: "p2", tags: [], inSession: false, ...(epic !== undefined ? { epic } : {}) };
}

describe("buildEpicEntries", () => {
	it("counts archived and Done tasks as done: three archived, one Done, two In Progress, two backlog is 4 of 8", () => {
		const tasks = [
			...["a1", "a2", "a3"].map((slug) => makeTask(slug, "archive", "auth")),
			makeTask("d1", "done", "auth"),
			makeTask("p1", "in-progress", "auth"),
			makeTask("p2", "in-progress", "auth"),
			makeTask("b1", "backlog", "auth"),
			makeTask("b2", "backlog", "auth"),
			makeTask("other", "archive", "billing"),
		];

		const { epics, unknownEpic } = buildEpicEntries({ notes: [makeEpic("auth"), makeEpic("billing")], tasks });

		expect(epics.map((epic) => [epic.slug, epic.done, epic.total])).toEqual([
			["auth", 4, 8],
			["billing", 1, 1],
		]);
		expect(unknownEpic).toEqual([]);
	});

	it("keeps the notes' order", () => {
		const { epics } = buildEpicEntries({ notes: [makeEpic("c"), makeEpic("a"), makeEpic("b")], tasks: [] });

		expect(epics.map((epic) => epic.slug)).toEqual(["c", "a", "b"]);
	});

	it("sends tasks naming an epic without a note to unknownEpic, marked, and ignores tasks with no epic", () => {
		const { epics, unknownEpic } = buildEpicEntries({
			notes: [makeEpic("auth")],
			tasks: [makeTask("lost", "todo", "gone"), makeTask("free", "todo"), makeTask("in", "todo", "auth")],
		});

		expect(unknownEpic).toEqual([{ ...makeTask("lost", "todo", "gone"), marks: ["unknown-epic"] }]);
		expect(epics.map((epic) => epic.total)).toEqual([1]);
	});

	it("keeps the counts of an unreadable epic note and never counts an unreadable task", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "bad", column: "todo", reason: "no frontmatter", inSession: false };
		const { epics } = buildEpicEntries({
			notes: [{ state: "unreadable", slug: "auth", reason: "no frontmatter" }],
			tasks: [makeTask("t", "done", "auth"), unreadable],
		});

		expect(epics).toEqual([{ state: "unreadable", slug: "auth", reason: "no frontmatter", done: 1, total: 1, derived: "in-progress" }]);
	});

	describe("derived status", () => {
		it.each<[string, TaskFolderId[], DerivedEpicStatus]>([
			["no tasks", [], "backlog"],
			["only todo and backlog tasks", ["todo", "backlog"], "backlog"],
			["a task in in-progress", ["todo", "in-progress"], "in-progress"],
			["a task in in-review", ["in-review"], "in-progress"],
			["a task in done", ["done"], "in-progress"],
			["a task in archive", ["archive"], "in-progress"],
		])("of an open epic with %s", (_label, columns, expected) => {
			const tasks = columns.map((column, index) => makeTask(`t${index}`, column, "auth"));

			const { epics } = buildEpicEntries({ notes: [makeEpic("auth")], tasks });

			expect(epics[0]?.derived).toBe(expected);
		});

		it("is done when the note says done, even with unstarted tasks", () => {
			const { epics } = buildEpicEntries({
				notes: [makeEpic("auth", { status: "done" })],
				tasks: [makeTask("t", "todo", "auth"), makeTask("b", "backlog", "auth")],
			});

			expect(epics[0]?.derived).toBe("done");
		});

		it("treats an unknown note status by its tasks", () => {
			const { epics } = buildEpicEntries({
				notes: [makeEpic("idle", { status: "unknown" }), makeEpic("busy", { status: "unknown" })],
				tasks: [makeTask("a", "todo", "idle"), makeTask("b", "in-review", "busy")],
			});

			expect(epics.map((epic) => [epic.slug, epic.derived])).toEqual([
				["idle", "backlog"],
				["busy", "in-progress"],
			]);
		});

		it("derives an unreadable note by its tasks alone", () => {
			const { epics } = buildEpicEntries({
				notes: [
					{ state: "unreadable", slug: "idle", reason: "x" },
					{ state: "unreadable", slug: "busy", reason: "x" },
				],
				tasks: [makeTask("a", "backlog", "idle"), makeTask("b", "in-progress", "busy")],
			});

			expect(epics.map((epic) => epic.derived)).toEqual(["backlog", "in-progress"]);
		});
	});
});
