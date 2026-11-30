import { describe, expect, it } from "vitest";
import groupBacklog from "@/service/observer/kanban/backlog/read/groupBacklog/index.js";
import type { BoardTask, SprintNote } from "@/service/observer/kanban/types/index.js";

/** A readable backlog task tagged with `sprint` (untagged when omitted). */
function makeTask(slug: string, sprint?: string): BoardTask {
	return { state: "readable", slug, column: "backlog", title: slug, priority: "p2", tags: [], inSession: false, ...(sprint !== undefined ? { sprint } : {}) };
}

/** A readable sprint note. */
function makeSprint(name: string, overrides: Partial<Extract<SprintNote, { state: "readable" }>> = {}): SprintNote {
	return { state: "readable", name, status: "planned", ...overrides };
}

describe("groupBacklog", () => {
	it("groups stragglers under the active sprint, active first then planned by start, missing start last, then name", () => {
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

	it("shows a task retagged to s5 only under s5, whatever the s4 note says", () => {
		const result = groupBacklog({
			tasks: [makeTask("moved", "s5")],
			sprints: [makeSprint("s4", { status: "active" }), makeSprint("s5")],
		});

		expect(result.groups.find((group) => group.sprint.name === "s4")?.tasks).toEqual([]);
		expect(result.groups.find((group) => group.sprint.name === "s5")?.tasks.map((task) => task.slug)).toEqual(["moved"]);
	});

	it.each([
		["closed", makeSprint("s1", { status: "closed" })],
		["unknown status", makeSprint("s1", { status: "unknown" })],
		["unreadable", { state: "unreadable", name: "s1", reason: "no frontmatter" } as SprintNote],
		["missing", makeSprint("other")],
	])("sends a task tagged with a %s sprint to unknownSprint, marked", (_label, sprint) => {
		const result = groupBacklog({ tasks: [makeTask("old", "s1")], sprints: [sprint] });

		expect(result.unknownSprint).toHaveLength(1);
		expect(result.unknownSprint[0]).toMatchObject({ slug: "old", marks: ["unknown-sprint"] });
		expect(result.groups.every((group) => group.tasks.length === 0)).toBe(true);
	});

	it("sends untagged and unreadable tasks to unassigned and lists unreadable sprint notes", () => {
		const unreadable: BoardTask = { state: "unreadable", slug: "bad", column: "backlog", reason: "x", inSession: false };

		const result = groupBacklog({
			tasks: [makeTask("free"), unreadable],
			sprints: [{ state: "unreadable", name: "s9", reason: "frontmatter is not a mapping" }],
		});

		expect(result.unassigned.map((task) => task.slug)).toEqual(["free", "bad"]);
		expect(result.unreadableSprints).toEqual([{ name: "s9", reason: "frontmatter is not a mapping" }]);
	});

	it("keeps the given task order inside each list", () => {
		const result = groupBacklog({ tasks: [makeTask("z", "s1"), makeTask("a", "s1")], sprints: [makeSprint("s1")] });

		expect(result.groups[0]?.tasks.map((task) => task.slug)).toEqual(["z", "a"]);
	});
});
