import { describe, expect, it } from "vitest";
import groupBacklog from "@/service/observer/kanban/backlog/read/groupBacklog/index.js";
import type { BoardTask, SprintNote, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** A readable task tagged with `sprint` (untagged when omitted), in the given folder. */
function makeTask(slug: string, sprint?: string, column: TaskFolderId = "backlog"): BoardTask {
	return { state: "readable", slug, column, title: slug, priority: "p2", tags: [], inSession: false, ...(sprint !== undefined ? { sprint } : {}) };
}

/** A readable sprint note. */
function makeSprint(name: string, overrides: Partial<Extract<SprintNote, { state: "readable" }>> = {}): SprintNote {
	return { state: "readable", name, status: "planned", ...overrides };
}

describe("groupBacklog", () => {
	it("groups active first, then planned by start, missing start last, then name", () => {
		const result = groupBacklog({
			tasks: [makeTask("a", "s4"), makeTask("b", "s5")],
			sprints: [
				makeSprint("s7"),
				makeSprint("s6", { start: "2026-12-01" }),
				makeSprint("s5", { start: "2026-11-15" }),
				makeSprint("s4", { status: "active", start: "2026-11-01" }),
			],
		});

		expect(result.groups.map((group) => group.sprint.name)).toEqual(["s4", "s5", "s6", "s7"]);
		expect(result.groups[0]).toMatchObject({ sprint: { name: "s4", status: "active", start: "2026-11-01" } });
		expect(result.groups[0]?.tasks.map((task) => task.slug)).toEqual(["a"]);
		expect(result.groups[1]?.tasks.map((task) => task.slug)).toEqual(["b"]);
	});

	it("puts every active sprint first, by name, whatever its start", () => {
		const result = groupBacklog({
			tasks: [],
			sprints: [
				makeSprint("s9", { start: "2026-01-01" }),
				makeSprint("s2", { status: "active", start: "2026-12-01" }),
				makeSprint("s1", { status: "active", start: "2026-12-05" }),
			],
		});

		expect(result.groups.map((group) => [group.sprint.name, group.sprint.status])).toEqual([
			["s1", "active"],
			["s2", "active"],
			["s9", "planned"],
		]);
	});

	it("keeps a group with no task", () => {
		const result = groupBacklog({ tasks: [], sprints: [makeSprint("s5")] });

		expect(result.groups).toEqual([{ sprint: { name: "s5", status: "planned" }, tasks: [] }]);
	});

	it("keeps the folder of each task in its group, whatever it is", () => {
		const result = groupBacklog({
			tasks: [makeTask("col", "s4", "in-progress"), makeTask("back", "s4"), makeTask("done", "s4", "done")],
			sprints: [makeSprint("s4", { status: "active" })],
		});

		expect(result.groups[0]?.tasks.map((task) => [task.slug, task.column])).toEqual([
			["col", "in-progress"],
			["back", "backlog"],
			["done", "done"],
		]);
	});

	it("shows a task retagged to s5 only under s5, whatever the s4 note says", () => {
		const result = groupBacklog({
			tasks: [makeTask("moved", "s5")],
			sprints: [makeSprint("s4", { status: "active" }), makeSprint("s5")],
		});

		expect(result.groups.find((group) => group.sprint.name === "s4")?.tasks).toEqual([]);
		expect(result.groups.find((group) => group.sprint.name === "s5")?.tasks.map((task) => task.slug)).toEqual(["moved"]);
	});

	it.each([
		["closed", makeSprint("s1", { status: "closed" }), "closed", undefined],
		["unknown-status", makeSprint("s1", { status: "unknown" }), "unknown-status", undefined],
		["unreadable", { state: "unreadable", name: "s1", reason: "no frontmatter" } as SprintNote, "unreadable", undefined],
		["missing", makeSprint("other"), "missing", ["unknown-sprint"]],
	])("lists a task tagged with a %s sprint in otherSprints, marked only when missing", (_label, sprint, reason, marks) => {
		const result = groupBacklog({ tasks: [makeTask("old", "s1")], sprints: [sprint] });

		expect(result.otherSprints).toHaveLength(1);
		expect(result.otherSprints[0]).toMatchObject({ name: "s1", reason });
		expect(result.otherSprints[0]?.tasks[0]?.marks).toEqual(marks);
		expect(result.groups.every((group) => group.tasks.length === 0)).toBe(true);
	});

	it("lists only sprints that have tasks, by name, one entry per sprint with its tasks in the given order", () => {
		const result = groupBacklog({
			tasks: [makeTask("z1", "s3"), makeTask("a1", "s1"), makeTask("z2", "s3")],
			sprints: [makeSprint("s1", { status: "closed" }), makeSprint("s2", { status: "closed" }), makeSprint("s3", { status: "closed" })],
		});

		expect(result.otherSprints.map((other) => [other.name, other.tasks.map((task) => task.slug)])).toEqual([
			["s1", ["a1"]],
			["s3", ["z1", "z2"]],
		]);
	});

	it("sends untagged and unreadable tasks to unassigned and lists unreadable sprint notes", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "bad", column: "todo", reason: "x", inSession: false };

		const result = groupBacklog({
			tasks: [makeTask("free"), unreadable],
			sprints: [{ state: "unreadable", name: "s9", reason: "frontmatter is not a mapping" }],
		});

		expect(result.unassigned.map((task) => [task.slug, task.column])).toEqual([
			["free", "backlog"],
			["bad", "todo"],
		]);
		expect(result.unassigned.every((task) => task.marks === undefined)).toBe(true);
		expect(result.unreadableSprints).toEqual([{ name: "s9", reason: "frontmatter is not a mapping" }]);
	});

	it("keeps the given task order inside each list", () => {
		const result = groupBacklog({ tasks: [makeTask("z", "s1"), makeTask("a", "s1")], sprints: [makeSprint("s1")] });

		expect(result.groups[0]?.tasks.map((task) => task.slug)).toEqual(["z", "a"]);
	});

	it("does not mark a task of a known sprint, and keeps the marks it already carries", () => {
		const tagged: BoardTask = { ...(makeTask("a", "s1") as Extract<BoardTask, { state: "readable" }>), marks: ["duplicated"] };

		const result = groupBacklog({ tasks: [tagged, { ...tagged, slug: "b", sprint: "gone" }], sprints: [makeSprint("s1")] });

		expect(result.groups[0]?.tasks[0]?.marks).toEqual(["duplicated"]);
		expect(result.otherSprints[0]?.tasks[0]?.marks).toEqual(["duplicated", "unknown-sprint"]);
	});
});
