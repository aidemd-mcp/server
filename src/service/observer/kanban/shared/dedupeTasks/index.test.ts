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
		const [kept] = dedupeTasks([makeTask("a", "todo", { marks: ["unranked"] }), makeTask("a", "done")]);

		expect(kept.marks).toEqual(["unranked", "duplicated"]);
	});

	it("dedupes unreadable notes by slug as well", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "a", column: "done", reason: "bad", inSession: false };

		const result = dedupeTasks([makeTask("a", "todo"), unreadable]);

		expect(result).toHaveLength(1);
		expect(result[0]).toMatchObject({ state: "readable", marks: ["duplicated"] });
	});

	it("does not change the input tasks", () => {
		const first = makeTask("a", "todo");

		dedupeTasks([first, makeTask("a", "done")]);

		expect(first.marks).toBeUndefined();
	});
});
