import { describe, expect, it } from "vitest";
import countSprints from "@/service/observer/kanban/roadmap/read/buildRoadmap/countSprints/index.js";
import type { BoardTask, SprintNote, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** A readable task in a folder, optionally naming a sprint. */
function makeTask(slug: string, column: TaskFolderId, sprint?: string): BoardTask {
	return {
		state: "readable",
		slug,
		column,
		title: slug,
		priority: "p2",
		tags: [],
		inSession: false,
		...(sprint !== undefined ? { sprint } : {}),
	};
}

/** A readable sprint note, dated when both sides are given. */
function makeSprint(
	name: string,
	status: "planned" | "active" | "closed" | "unknown" = "planned",
	start?: string,
	end?: string,
): SprintNote {
	return {
		state: "readable",
		name,
		status,
		...(start !== undefined ? { start } : {}),
		...(end !== undefined ? { end } : {}),
	};
}

describe("countSprints", () => {
	it("makes one entry per sprint note named by a task, counting done from done/ and archive/", () => {
		const result = countSprints({
			tasks: [
				makeTask("a", "done", "s3"),
				makeTask("b", "archive", "s3"),
				makeTask("c", "todo", "s3"),
				makeTask("d", "in-progress", "s4"),
			],
			sprints: [
				makeSprint("s3", "closed", "2026-03-01", "2026-03-14"),
				makeSprint("s4", "active", "2026-03-15", "2026-03-28"),
				makeSprint("s5"),
			],
		});

		expect(result).toEqual([
			{ name: "s3", status: "closed", span: { start: "2026-03-01", end: "2026-03-14" }, total: 3, done: 2 },
			{ name: "s4", status: "active", span: { start: "2026-03-15", end: "2026-03-28" }, total: 1, done: 0 },
		]);
	});

	it("orders entries by start, then name, undated last", () => {
		const result = countSprints({
			tasks: [makeTask("a", "todo", "z"), makeTask("b", "todo", "late"), makeTask("c", "todo", "early")],
			sprints: [
				makeSprint("z"),
				makeSprint("late", "planned", "2026-05-01", "2026-05-14"),
				makeSprint("early", "planned", "2026-01-01", "2026-01-14"),
			],
		});

		expect(result.map((entry) => entry.name)).toEqual(["early", "late", "z"]);
		expect(result[2]).toMatchObject({ span: null });
	});

	it("keeps an unreadable note with status unknown, no span and its reason", () => {
		const result = countSprints({
			tasks: [makeTask("a", "done", "broken")],
			sprints: [{ state: "unreadable", name: "broken", reason: "frontmatter is not valid YAML" }],
		});

		expect(result).toEqual([
			{ name: "broken", status: "unknown", span: null, total: 1, done: 1, unreadable: "frontmatter is not valid YAML" },
		]);
	});

	it("adds nothing for a task naming a sprint with no note, or naming none", () => {
		const result = countSprints({
			tasks: [makeTask("a", "todo", "ghost"), makeTask("b", "todo")],
			sprints: [makeSprint("s1")],
		});

		expect(result).toEqual([]);
	});

	it("ignores unreadable tasks", () => {
		const result = countSprints({
			tasks: [{ state: "unreadable", slug: "x", column: "todo", reason: "bad", inSession: false }, makeTask("a", "todo", "s1")],
			sprints: [makeSprint("s1")],
		});

		expect(result).toMatchObject([{ name: "s1", total: 1 }]);
	});

	it("counts the given tasks only", () => {
		const sprints = [makeSprint("s1")];

		expect(countSprints({ tasks: [makeTask("a", "todo", "s1")], sprints })[0]).toMatchObject({ total: 1 });
		expect(countSprints({ tasks: [], sprints })).toEqual([]);
	});
});
