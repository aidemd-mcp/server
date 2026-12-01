import { describe, expect, it } from "vitest";
import markUnknownEpic from "@/service/observer/kanban/shared/markUnknownEpic/index.js";
import type { BoardTask, EpicNote } from "@/service/observer/kanban/types/index.js";

/** A readable task naming `epic` (none when omitted). */
function makeTask(slug: string, epic?: string, overrides: Partial<Extract<BoardTask, { state: "readable" }>> = {}): BoardTask {
	return { state: "readable", slug, column: "todo", title: slug, priority: "p2", tags: [], inSession: false, ...(epic !== undefined ? { epic } : {}), ...overrides };
}

describe("markUnknownEpic", () => {
	const notes: EpicNote[] = [
		{ state: "readable", slug: "auth", title: "Auth", status: "open" },
		{ state: "unreadable", slug: "billing", reason: "no frontmatter" },
	];

	it("marks a readable task naming an epic with no note", () => {
		expect(markUnknownEpic({ tasks: [makeTask("t", "gone")], notes })).toEqual([makeTask("t", "gone", { marks: ["unknown-epic"] })]);
	});

	it("leaves tasks of a readable or unreadable epic note and tasks with no epic untouched", () => {
		const tasks = [makeTask("a", "auth"), makeTask("b", "billing"), makeTask("c")];

		expect(markUnknownEpic({ tasks, notes })).toEqual(tasks);
	});

	it("leaves an unreadable task untouched", () => {
		const task: BoardTask = { state: "unreadable", slug: "bad", column: "todo", reason: "x", inSession: false };

		expect(markUnknownEpic({ tasks: [task], notes })).toEqual([task]);
	});

	it("appends after existing marks, never twice, and does not mutate", () => {
		const task = makeTask("t", "gone", { marks: ["duplicated"] });
		const once = markUnknownEpic({ tasks: [task], notes });

		expect(once[0]).toMatchObject({ marks: ["duplicated", "unknown-epic"] });
		expect(task.marks).toEqual(["duplicated"]);
		expect(markUnknownEpic({ tasks: once, notes })).toEqual(once);
	});
});
