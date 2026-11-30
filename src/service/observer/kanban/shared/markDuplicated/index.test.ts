import { describe, expect, it } from "vitest";
import markDuplicated from "@/service/observer/kanban/shared/markDuplicated/index.js";
import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/** Builds a readable task with the defaults every test shares. */
function makeTask(slug: string, overrides: Partial<Extract<BoardTask, { state: "readable" }>> = {}): BoardTask {
	return { state: "readable", slug, column: "todo", title: slug, priority: "p2", tags: [], inSession: false, ...overrides };
}

/** Builds an unreadable task. */
function makeUnreadable(slug: string): BoardTask {
	return { state: "unreadable", slug, column: "todo", reason: "no frontmatter", inSession: false };
}

describe("markDuplicated", () => {
	it("marks a named readable task", () => {
		const [task] = markDuplicated({ tasks: [makeTask("a")], slugs: new Set(["a"]) });

		expect(task.marks).toEqual(["duplicated"]);
	});

	it("marks a named unreadable task and keeps it unreadable", () => {
		const [task] = markDuplicated({ tasks: [makeUnreadable("a")], slugs: new Set(["a"]) });

		expect(task).toMatchObject({ state: "unreadable", slug: "a", marks: ["duplicated"] });
	});

	it("appends after the marks the task already had", () => {
		const [task] = markDuplicated({ tasks: [makeTask("a", { marks: ["unknown-sprint"] })], slugs: new Set(["a"]) });

		expect(task.marks).toEqual(["unknown-sprint", "duplicated"]);
	});

	it("never adds the mark twice", () => {
		const [task] = markDuplicated({ tasks: [makeTask("a", { marks: ["duplicated"] })], slugs: new Set(["a"]) });

		expect(task.marks).toEqual(["duplicated"]);
	});

	it("returns tasks that are not named untouched", () => {
		const other = makeTask("b");

		const [, result] = markDuplicated({ tasks: [makeTask("a"), other], slugs: new Set(["a"]) });

		expect(result).toBe(other);
		expect(result.marks).toBeUndefined();
	});

	it("keeps the order and leaves the input unmutated", () => {
		const tasks = [makeTask("a"), makeTask("b"), makeTask("c")];

		const result = markDuplicated({ tasks, slugs: new Set(["c", "a"]) });

		expect(result.map((task) => task.slug)).toEqual(["a", "b", "c"]);
		expect(tasks.every((task) => task.marks === undefined)).toBe(true);
	});
});
