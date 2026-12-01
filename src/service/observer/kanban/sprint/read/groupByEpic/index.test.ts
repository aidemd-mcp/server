import { describe, expect, it } from "vitest";
import groupByEpic from "@/service/observer/kanban/sprint/read/groupByEpic/index.js";
import type { BoardTask, EpicNote, ReadableTask, SprintNote, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** A readable task in a folder, with the given overrides. */
function makeTask(slug: string, column: TaskFolderId, overrides: Partial<ReadableTask> = {}): BoardTask {
	return { state: "readable", slug, column, title: slug, priority: "p2", tags: [], inSession: false, ...overrides };
}

/** A readable epic note. */
function makeEpic(slug: string): EpicNote {
	return { state: "readable", slug, title: slug, status: "open" };
}

/** A dated, readable sprint note. */
function makeSprint(name: string, start: string, end: string): SprintNote {
	return { state: "readable", name, start, end, status: "active" };
}

const SPRINTS = [makeSprint("s3", "2026-10-12", "2026-11-06"), makeSprint("s4", "2026-11-09", "2026-12-06")];

describe("groupByEpic", () => {
	it("groups in roadmap order, with each epic's tasks by priority and the no-epic group last", () => {
		const tasks = [
			makeTask("scoring-1", "todo", { sprint: "s4", epic: "scoring", priority: "p1" }),
			makeTask("auth-low", "todo", { sprint: "s4", epic: "auth", priority: "p3" }),
			makeTask("auth-high", "in-progress", { sprint: "s4", epic: "auth", priority: "p0" }),
			makeTask("auth-old", "archive", { sprint: "s3", epic: "auth" }),
			makeTask("loose", "todo", { sprint: "s4" }),
			makeTask("elsewhere", "todo", { sprint: "s5", epic: "auth" }),
		];

		const groups = groupByEpic({ name: "s4", tasks, sprints: SPRINTS, notes: [makeEpic("scoring"), makeEpic("auth")] });

		expect(groups.map((group) => group.epic?.slug ?? null)).toEqual(["auth", "scoring", null]);
		expect(groups[0].tasks.map((entry) => entry.task.slug)).toEqual(["auth-high", "auth-low"]);
		expect(groups[1].tasks.map((entry) => entry.task.slug)).toEqual(["scoring-1"]);
		expect(groups[2].tasks.map((entry) => entry.task.slug)).toEqual(["loose"]);
	});

	it("puts a task naming an epic with no note in the no-epic group, marked unknown-epic", () => {
		const tasks = [makeTask("ghost-task", "todo", { sprint: "s4", epic: "ghost" })];

		const groups = groupByEpic({ name: "s4", tasks, sprints: SPRINTS, notes: [] });

		expect(groups).toHaveLength(1);
		expect(groups[0].epic).toBeNull();
		expect(groups[0].tasks[0].task).toMatchObject({ slug: "ghost-task", marks: ["unknown-epic"] });
	});

	it("resolves each task's blockers against every task of the board, inside the sprint or not", () => {
		const tasks = [
			makeTask("export-csv", "todo", { sprint: "s4", epic: "scoring", blockedBy: ["schema-v2", "shipped", "ghost"] }),
			makeTask("schema-v2", "backlog"),
			makeTask("shipped", "archive", { sprint: "s3" }),
		];

		const [group] = groupByEpic({ name: "s4", tasks, sprints: SPRINTS, notes: [makeEpic("scoring")] });

		expect(group.tasks[0].blockers).toEqual([
			{ slug: "schema-v2", state: "open" },
			{ slug: "shipped", state: "done" },
			{ slug: "ghost", state: "missing" },
		]);
	});

	it("lists a task left in backlog with its folder and leaves out groups with no task", () => {
		const tasks = [makeTask("stray", "backlog", { sprint: "s4", epic: "auth" }), makeTask("other", "todo", { sprint: "s3", epic: "scoring" })];

		const groups = groupByEpic({ name: "s4", tasks, sprints: SPRINTS, notes: [makeEpic("auth"), makeEpic("scoring")] });

		expect(groups.map((group) => group.epic?.slug)).toEqual(["auth"]);
		expect(groups[0].tasks[0].task.column).toBe("backlog");
	});

	it("gives no group for a sprint with no tasks and skips unreadable tasks", () => {
		const tasks: BoardTask[] = [{ state: "unreadable", slug: "u", column: "todo", reason: "bad", inSession: false }];

		expect(groupByEpic({ name: "s4", tasks, sprints: SPRINTS, notes: [makeEpic("auth")] })).toEqual([]);
	});

	it("does not mutate its input", () => {
		const tasks = [makeTask("ghost-task", "todo", { sprint: "s4", epic: "ghost" })];
		const before = JSON.stringify(tasks);

		groupByEpic({ name: "s4", tasks, sprints: SPRINTS, notes: [] });

		expect(JSON.stringify(tasks)).toBe(before);
	});
});
