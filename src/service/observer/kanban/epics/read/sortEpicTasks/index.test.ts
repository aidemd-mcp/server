import { describe, expect, it } from "vitest";
import sortEpicTasks from "@/service/observer/kanban/epics/read/sortEpicTasks/index.js";
import type { BoardTask, SprintNote } from "@/service/observer/kanban/types/index.js";

/** A readable task, optionally in a sprint. */
function makeTask(slug: string, sprint?: string, priority: "p0" | "p1" | "p2" | "p3" = "p2"): BoardTask {
	return {
		state: "readable",
		slug,
		column: "todo",
		title: slug,
		priority,
		tags: [],
		inSession: false,
		...(sprint !== undefined ? { sprint } : {}),
	};
}

const sprints: SprintNote[] = [
	{ state: "readable", name: "early", status: "closed", start: "2026-01-01", end: "2026-01-14" },
	{ state: "readable", name: "later", status: "planned", start: "2026-02-01", end: "2026-02-14" },
	{ state: "readable", name: "undated", status: "planned" },
	{ state: "unreadable", name: "broken", reason: "no frontmatter" },
];

describe("sortEpicTasks", () => {
	it("orders by the start of each task's dated sprint, then by compareTasks", () => {
		const result = sortEpicTasks({
			tasks: [makeTask("b-later", "later"), makeTask("z-early", "early"), makeTask("a-early", "early", "p3"), makeTask("a-first", "early", "p0")],
			sprints,
		});

		expect(result.map((task) => task.slug)).toEqual(["a-first", "z-early", "a-early", "b-later"]);
	});

	it("puts tasks in no dated sprint last, in compareTasks order", () => {
		const result = sortEpicTasks({
			tasks: [makeTask("none-b"), makeTask("undated-a", "undated"), makeTask("ghost", "ghost"), makeTask("broken", "broken"), makeTask("dated", "later")],
			sprints,
		});

		expect(result.map((task) => task.slug)).toEqual(["dated", "broken", "ghost", "none-b", "undated-a"]);
	});

	it("lists an unreadable task with the undated ones and does not mutate its input", () => {
		const tasks: BoardTask[] = [
			{ state: "unreadable", slug: "bad", column: "archive", reason: "x", inSession: false },
			makeTask("ok", "early"),
		];

		const result = sortEpicTasks({ tasks, sprints });

		expect(result.map((task) => task.slug)).toEqual(["ok", "bad"]);
		expect(tasks.map((task) => task.slug)).toEqual(["bad", "ok"]);
	});
});
