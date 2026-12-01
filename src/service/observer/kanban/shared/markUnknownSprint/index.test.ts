import { describe, expect, it } from "vitest";
import markUnknownSprint from "@/service/observer/kanban/shared/markUnknownSprint/index.js";
import type { BoardTask, SprintNote } from "@/service/observer/kanban/types/index.js";

/** A readable task naming `sprint` (none when omitted). */
function makeTask(slug: string, sprint?: string, overrides: Partial<Extract<BoardTask, { state: "readable" }>> = {}): BoardTask {
	return { state: "readable", slug, column: "todo", title: slug, priority: "p2", tags: [], inSession: false, ...(sprint !== undefined ? { sprint } : {}), ...overrides };
}

describe("markUnknownSprint", () => {
	const sprints: SprintNote[] = [
		{ state: "readable", name: "s1", status: "active" },
		{ state: "unreadable", name: "s2", reason: "no frontmatter" },
	];

	it("marks a readable task naming a sprint with no note", () => {
		expect(markUnknownSprint({ tasks: [makeTask("t", "gone")], sprints })).toEqual([makeTask("t", "gone", { marks: ["unknown-sprint"] })]);
	});

	it("leaves tasks of a readable or unreadable sprint note and tasks with no sprint untouched", () => {
		const tasks = [makeTask("a", "s1"), makeTask("b", "s2"), makeTask("c")];

		expect(markUnknownSprint({ tasks, sprints })).toEqual(tasks);
	});

	it("leaves an unreadable task untouched", () => {
		const task: BoardTask = { state: "unreadable", slug: "bad", column: "todo", reason: "x", inSession: false };

		expect(markUnknownSprint({ tasks: [task], sprints })).toEqual([task]);
	});

	it("appends after existing marks, never twice, and does not mutate", () => {
		const task = makeTask("t", "gone", { marks: ["unknown-epic"] });
		const once = markUnknownSprint({ tasks: [task], sprints });

		expect(once[0]).toMatchObject({ marks: ["unknown-epic", "unknown-sprint"] });
		expect(task.marks).toEqual(["unknown-epic"]);
		expect(markUnknownSprint({ tasks: once, sprints })).toEqual(once);
	});
});
