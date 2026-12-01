import { describe, expect, it } from "vitest";
import dedupeTasks from "@/service/observer/kanban/shared/dedupeTasks/index.js";
import type { BoardTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** Builds a readable task with the defaults every test shares. */
function makeTask(slug: string, column: TaskFolderId, overrides: Partial<Extract<BoardTask, { state: "readable" }>> = {}): BoardTask {
	return { state: "readable", slug, column, title: slug, priority: "p2", tags: [], inSession: false, ...overrides };
}

describe("dedupeTasks", () => {
	it("returns tasks with unique slugs untouched, with no marks", () => {
		const tasks = [makeTask("a", "todo"), makeTask("b", "done")];

		expect(dedupeTasks(tasks)).toEqual(tasks);
	});

	it("keeps the first copy, drops later ones and marks the kept one duplicated", () => {
		const result = dedupeTasks([makeTask("a", "todo"), makeTask("b", "todo"), makeTask("a", "done"), makeTask("a", "archive")]);

		expect(result.map((task) => [task.slug, task.column])).toEqual([
			["a", "todo"],
			["b", "todo"],
		]);
		expect(result[0].marks).toEqual(["duplicated"]);
		expect(result[1].marks).toBeUndefined();
	});

	it("keeps marks the task already had and appends duplicated", () => {
		const [kept] = dedupeTasks([makeTask("a", "todo", { marks: ["unknown-epic"] }), makeTask("a", "done")]);

		expect(kept.marks).toEqual(["unknown-epic", "duplicated"]);
	});

	it("dedupes unreadable notes by slug as well", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "a", column: "done", reason: "bad", inSession: false };

		const result = dedupeTasks([makeTask("a", "todo"), unreadable]);

		expect(result).toHaveLength(1);
		expect(result[0]).toMatchObject({ state: "readable", marks: ["duplicated"] });
	});

	it("keeps the readable copy over an unreadable one that comes first, marked duplicated", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "a", column: "todo", reason: "bad", inSession: false };

		const result = dedupeTasks([unreadable, makeTask("a", "backlog")]);

		expect(result).toHaveLength(1);
		expect(result[0]).toMatchObject({ state: "readable", column: "backlog", marks: ["duplicated"] });
	});

	it("places the kept readable copy at its own position", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "a", column: "todo", reason: "bad", inSession: false };

		const result = dedupeTasks([unreadable, makeTask("b", "todo"), makeTask("a", "done")]);

		expect(result.map((task) => [task.slug, task.column])).toEqual([
			["b", "todo"],
			["a", "done"],
		]);
	});

	it("keeps the first of two unreadable copies, marked duplicated", () => {
		const first: BoardTask = { state: "unreadable", slug: "a", column: "todo", reason: "first", inSession: false };
		const second: BoardTask = { state: "unreadable", slug: "a", column: "done", reason: "second", inSession: false };

		const result = dedupeTasks([first, second]);

		expect(result).toHaveLength(1);
		expect(result[0]).toMatchObject({ state: "unreadable", column: "todo", reason: "first", marks: ["duplicated"] });
	});

	it("keeps the first of two readable copies even when an unreadable one lies between", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "a", column: "in-progress", reason: "bad", inSession: false };

		const [kept] = dedupeTasks([makeTask("a", "todo"), unreadable, makeTask("a", "done")]);

		expect(kept).toMatchObject({ state: "readable", column: "todo", marks: ["duplicated"] });
	});

	it("does not change the input tasks", () => {
		const first = makeTask("a", "todo");

		dedupeTasks([first, makeTask("a", "done")]);

		expect(first.marks).toBeUndefined();
	});
});
