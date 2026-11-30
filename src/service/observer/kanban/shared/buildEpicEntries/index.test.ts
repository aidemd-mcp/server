import { describe, expect, it } from "vitest";
import buildEpicEntries from "@/service/observer/kanban/shared/buildEpicEntries/index.js";
import type { BoardTask, EpicNote, TaskFolderId } from "@/service/observer/kanban/types/index.js";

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

		const { epics, unknownEpic } = buildEpicEntries({ notes: [makeEpic("auth"), makeEpic("billing")], tasks, order: [] });

		expect(epics.map((epic) => [epic.slug, epic.done, epic.total])).toEqual([
			["auth", 4, 8],
			["billing", 1, 1],
		]);
		expect(unknownEpic).toEqual([]);
	});

	it("orders by the given order first, then the rest by slug, skipping order slugs without a note", () => {
		const { epics } = buildEpicEntries({
			notes: [makeEpic("a"), makeEpic("b"), makeEpic("c"), makeEpic("d")],
			tasks: [],
			order: ["ghost", "c", "a"],
		});

		expect(epics.map((epic) => epic.slug)).toEqual(["c", "a", "b", "d"]);
	});

	it("sends tasks naming an epic without a note to unknownEpic, marked, and ignores tasks with no epic", () => {
		const { epics, unknownEpic } = buildEpicEntries({
			notes: [makeEpic("auth")],
			tasks: [makeTask("lost", "todo", "gone"), makeTask("free", "todo"), makeTask("in", "todo", "auth")],
			order: [],
		});

		expect(unknownEpic).toEqual([{ ...makeTask("lost", "todo", "gone"), marks: ["unknown-epic"] }]);
		expect(epics.map((epic) => epic.total)).toEqual([1]);
	});

	it("keeps the counts of an unreadable epic note and never counts an unreadable task", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "bad", column: "todo", reason: "no frontmatter", inSession: false };
		const { epics } = buildEpicEntries({
			notes: [{ state: "unreadable", slug: "auth", reason: "no frontmatter" }],
			tasks: [makeTask("t", "done", "auth"), unreadable],
			order: [],
		});

		expect(epics).toEqual([{ state: "unreadable", slug: "auth", reason: "no frontmatter", done: 1, total: 1 }]);
	});
});
