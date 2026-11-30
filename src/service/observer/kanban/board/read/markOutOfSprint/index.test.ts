import { describe, expect, it } from "vitest";
import markOutOfSprint from "@/service/observer/kanban/board/read/markOutOfSprint/index.js";
import type { BoardSprint, BoardTask } from "@/service/observer/kanban/types/index.js";

/** Builds a readable todo task with the defaults every test shares. */
function makeTask(slug: string, overrides: Partial<Extract<BoardTask, { state: "readable" }>> = {}): BoardTask {
	return { state: "readable", slug, column: "todo", title: slug, priority: "p2", tags: [], inSession: false, ...overrides };
}

const ACTIVE: BoardSprint = { state: "active", sprint: { name: "s4" } };

describe("markOutOfSprint", () => {
	it("leaves a task tagged with the active sprint unmarked", () => {
		const [task] = markOutOfSprint({ tasks: [makeTask("a", { sprint: "s4" })], sprint: ACTIVE });

		expect(task.marks).toBeUndefined();
	});

	it("marks a task tagged with another sprint, or with none, out-of-sprint", () => {
		const result = markOutOfSprint({ tasks: [makeTask("a", { sprint: "s3" }), makeTask("b")], sprint: ACTIVE });

		expect(result.map((task) => task.marks)).toEqual([["out-of-sprint"], ["out-of-sprint"]]);
	});

	it("marks every task when no sprint is active", () => {
		const result = markOutOfSprint({ tasks: [makeTask("a", { sprint: "s4" })], sprint: { state: "none", next: null } });

		expect(result[0].marks).toEqual(["out-of-sprint"]);
	});

	it("accepts a task tagged with any of the active sprints of a conflict", () => {
		const sprint: BoardSprint = { state: "conflict", active: [{ name: "s4" }, { name: "s5" }] };

		const result = markOutOfSprint({ tasks: [makeTask("a", { sprint: "s5" }), makeTask("b", { sprint: "s6" })], sprint });

		expect(result.map((task) => task.marks)).toEqual([undefined, ["out-of-sprint"]]);
	});

	it("keeps unreadable tasks as they are", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "u", column: "todo", reason: "bad", inSession: false };

		expect(markOutOfSprint({ tasks: [unreadable], sprint: ACTIVE })).toEqual([unreadable]);
	});

	it("keeps marks a task already had", () => {
		const [task] = markOutOfSprint({ tasks: [makeTask("a", { marks: ["duplicated"] })], sprint: ACTIVE });

		expect(task.marks).toEqual(["duplicated", "out-of-sprint"]);
	});
});
