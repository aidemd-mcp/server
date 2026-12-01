import { describe, expect, it } from "vitest";
import keepActiveSprint from "@/service/observer/kanban/board/read/keepActiveSprint/index.js";
import type { BoardSprint, BoardTask, ReadableTask } from "@/service/observer/kanban/types/index.js";

/** Builds a readable todo task with the defaults every test shares. */
function makeTask(slug: string, overrides: Partial<ReadableTask> = {}): BoardTask {
	return { state: "readable", slug, column: "todo", title: slug, priority: "p2", tags: [], inSession: false, ...overrides };
}

const ACTIVE: BoardSprint = { state: "active", sprint: { name: "s4" } };
const NONE: BoardSprint = { state: "none", next: null };

describe("keepActiveSprint", () => {
	it("keeps a task of the active sprint and leaves out another sprint's and an untagged one", () => {
		const tasks = [makeTask("a", { sprint: "s4" }), makeTask("b", { sprint: "s3" }), makeTask("c")];

		expect(keepActiveSprint({ tasks, sprint: ACTIVE }).map((task) => task.slug)).toEqual(["a"]);
	});

	it("counts any active sprint's name when there is a conflict", () => {
		const sprint: BoardSprint = { state: "conflict", active: [{ name: "s4" }, { name: "s5" }] };
		const tasks = [makeTask("a", { sprint: "s5" }), makeTask("b", { sprint: "s6" }), makeTask("c", { sprint: "s4" })];

		expect(keepActiveSprint({ tasks, sprint }).map((task) => task.slug)).toEqual(["a", "c"]);
	});

	it("keeps nothing when no sprint is active", () => {
		expect(keepActiveSprint({ tasks: [makeTask("a", { sprint: "s4" })], sprint: NONE })).toEqual([]);
	});

	it("leaves out unreadable tasks", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "u", column: "todo", reason: "bad", inSession: false };

		expect(keepActiveSprint({ tasks: [unreadable], sprint: ACTIVE })).toEqual([]);
	});

	it("keeps the given order and the marks a task already has", () => {
		const tasks = [makeTask("b", { sprint: "s4", marks: ["duplicated"] }), makeTask("a", { sprint: "s4" })];

		const kept = keepActiveSprint({ tasks, sprint: ACTIVE });

		expect(kept.map((task) => task.slug)).toEqual(["b", "a"]);
		expect(kept[0].marks).toEqual(["duplicated"]);
	});
});
