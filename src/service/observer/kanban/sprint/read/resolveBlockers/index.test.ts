import { describe, expect, it } from "vitest";
import resolveBlockers from "@/service/observer/kanban/sprint/read/resolveBlockers/index.js";
import type { BoardTask, ReadableTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** A readable task in a folder, with the given overrides. */
function makeTask(slug: string, column: TaskFolderId, overrides: Partial<ReadableTask> = {}): BoardTask {
	return { state: "readable", slug, column, title: slug, priority: "p2", tags: [], inSession: false, ...overrides };
}

/** An unreadable task in a folder. */
function makeBroken(slug: string, column: TaskFolderId): BoardTask {
	return { state: "unreadable", slug, column, reason: "bad", inSession: false };
}

/** The slug lookup `resolveBlockers` takes, from a list of tasks. */
function indexOf(...tasks: BoardTask[]): Map<string, BoardTask> {
	return new Map(tasks.map((task) => [task.slug, task]));
}

describe("resolveBlockers", () => {
	it("resolves done, archived, open, unreadable and missing blockers in the order named", () => {
		const task = makeTask("export-csv", "todo", { blockedBy: ["a", "b", "c", "d", "e"] });
		const bySlug = indexOf(makeTask("a", "done"), makeTask("b", "archive"), makeTask("c", "backlog"), makeBroken("d", "done"));

		expect(resolveBlockers({ task, bySlug })).toEqual([
			{ slug: "a", state: "done" },
			{ slug: "b", state: "done" },
			{ slug: "c", state: "open" },
			{ slug: "d", state: "done" },
			{ slug: "e", state: "missing" },
		]);
	});

	it("treats an unreadable blocker in an open folder as open", () => {
		const task = makeTask("t", "todo", { blockedBy: ["d"] });

		expect(resolveBlockers({ task, bySlug: indexOf(makeBroken("d", "todo")) })).toEqual([{ slug: "d", state: "open" }]);
	});

	it("lists a repeated slug once, at its first place", () => {
		const task = makeTask("t", "todo", { blockedBy: ["x", "y", "x"] });

		expect(resolveBlockers({ task, bySlug: new Map() })).toEqual([
			{ slug: "x", state: "missing" },
			{ slug: "y", state: "missing" },
		]);
	});

	it("gives none for a task with no blockers and for an unreadable task", () => {
		expect(resolveBlockers({ task: makeTask("t", "todo"), bySlug: new Map() })).toEqual([]);
		expect(resolveBlockers({ task: makeBroken("u", "todo"), bySlug: new Map() })).toEqual([]);
	});
});
