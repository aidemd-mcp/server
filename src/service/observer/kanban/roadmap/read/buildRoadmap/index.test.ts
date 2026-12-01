import { describe, expect, it } from "vitest";
import buildRoadmap from "@/service/observer/kanban/roadmap/read/buildRoadmap/index.js";
import type { BoardTask, EpicEntry, SprintNote, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** A readable task in a folder, optionally naming an epic and a sprint. */
function makeTask({
	slug,
	column = "todo",
	epic,
	sprint,
}: {
	slug: string;
	column?: TaskFolderId;
	epic?: string;
	sprint?: string;
}): BoardTask {
	return {
		state: "readable",
		slug,
		column,
		title: slug,
		priority: "p2",
		tags: [],
		inSession: false,
		...(epic !== undefined ? { epic } : {}),
		...(sprint !== undefined ? { sprint } : {}),
	};
}

/** A readable epic entry. */
function makeEpic(slug: string, status: "open" | "done" = "open"): EpicEntry {
	return { state: "readable", slug, title: slug, status, done: 0, total: 0, derived: "backlog" };
}

/** A readable sprint note, dated when both sides are given. */
function makeSprint(name: string, status: "planned" | "active" | "closed" = "planned", start?: string, end?: string): SprintNote {
	return {
		state: "readable",
		name,
		status,
		...(start !== undefined ? { start } : {}),
		...(end !== undefined ? { end } : {}),
	};
}

describe("buildRoadmap", () => {
	const sprints = [
		makeSprint("s3", "closed", "2026-03-01", "2026-03-14"),
		makeSprint("s4", "active", "2026-03-15", "2026-03-28"),
		makeSprint("s5", "planned", "2026-04-01", "2026-04-14"),
	];

	it("gives each epic a row with its span and per-sprint counts; unsprinted tasks fall under no sprint", () => {
		const tasks = [
			makeTask({ slug: "a1", column: "archive", epic: "auth", sprint: "s3" }),
			makeTask({ slug: "a2", column: "done", epic: "auth", sprint: "s3" }),
			makeTask({ slug: "a3", column: "archive", epic: "auth", sprint: "s3" }),
			makeTask({ slug: "a4", column: "done", epic: "auth", sprint: "s4" }),
			makeTask({ slug: "a5", column: "in-progress", epic: "auth", sprint: "s4" }),
			makeTask({ slug: "a6", column: "todo", epic: "auth", sprint: "s4" }),
			makeTask({ slug: "a7", column: "backlog", epic: "auth" }),
			makeTask({ slug: "a8", column: "backlog", epic: "auth" }),
		];

		const { rows, noEpic } = buildRoadmap({ tasks, sprints, epics: [makeEpic("auth")] });

		expect(rows).toHaveLength(1);
		expect(rows[0].span).toEqual({ start: "2026-03-01", end: "2026-03-28" });
		expect(rows[0].sprints).toEqual([
			{ name: "s3", status: "closed", span: { start: "2026-03-01", end: "2026-03-14" }, total: 3, done: 3 },
			{ name: "s4", status: "active", span: { start: "2026-03-15", end: "2026-03-28" }, total: 3, done: 1 },
		]);
		expect(noEpic).toEqual([]);
	});

	it("counts a sprint under two epics separately", () => {
		const tasks = [
			makeTask({ slug: "a", column: "done", epic: "auth", sprint: "s4" }),
			makeTask({ slug: "b", column: "todo", epic: "auth", sprint: "s4" }),
			makeTask({ slug: "c", column: "todo", epic: "data", sprint: "s4" }),
		];

		const { rows } = buildRoadmap({ tasks, sprints, epics: [makeEpic("auth"), makeEpic("data")] });

		expect(rows.map((row) => [row.epic.slug, row.sprints.map(({ name, total, done }) => ({ name, total, done }))])).toEqual([
			["auth", [{ name: "s4", total: 2, done: 1 }]],
			["data", [{ name: "s4", total: 1, done: 0 }]],
		]);
	});

	it("puts tasks with no epic or an epic no note describes under noEpic", () => {
		const tasks = [
			makeTask({ slug: "a", sprint: "s4" }),
			makeTask({ slug: "b", column: "done", epic: "ghost", sprint: "s4" }),
			makeTask({ slug: "c", column: "todo", epic: "auth", sprint: "s5" }),
		];

		const { rows, noEpic } = buildRoadmap({ tasks, sprints, epics: [makeEpic("auth")] });

		expect(noEpic).toEqual([{ name: "s4", status: "active", span: { start: "2026-03-15", end: "2026-03-28" }, total: 2, done: 1 }]);
		expect(rows[0].sprints.map((entry) => entry.name)).toEqual(["s5"]);
	});

	it("lists only dated sprints on the axis, empty ones included, in sprint order", () => {
		const { sprints: axis } = buildRoadmap({
			tasks: [],
			sprints: [makeSprint("undated"), sprints[2], { state: "unreadable", name: "broken", reason: "bad" }, sprints[0]],
			epics: [],
		});

		expect(axis).toEqual([
			{ name: "s3", status: "closed", start: "2026-03-01", end: "2026-03-14" },
			{ name: "s5", status: "planned", start: "2026-04-01", end: "2026-04-14" },
		]);
	});

	it("keeps a row for every epic note, done and unreadable ones included, undated epics after dated ones", () => {
		const unreadable: EpicEntry = { state: "unreadable", slug: "broken", reason: "bad", done: 0, total: 0, derived: "backlog" };
		const tasks = [makeTask({ slug: "a", epic: "late", sprint: "s5" }), makeTask({ slug: "b", epic: "early", sprint: "s3" })];

		const { rows } = buildRoadmap({
			tasks,
			sprints,
			epics: [unreadable, makeEpic("finished", "done"), makeEpic("late"), makeEpic("early")],
		});

		expect(rows.map((row) => row.epic.slug)).toEqual(["early", "late", "broken", "finished"]);
		expect(rows[2]).toMatchObject({ span: null, sprints: [] });
	});

	it("gives an epic whose tasks are in no sprint a null span and no sprints", () => {
		const { rows } = buildRoadmap({ tasks: [makeTask({ slug: "a", epic: "auth" })], sprints, epics: [makeEpic("auth")] });

		expect(rows).toEqual([{ epic: makeEpic("auth"), span: null, sprints: [] }]);
	});

	it("carries no task or slug in its answer", () => {
		const tasks = [makeTask({ slug: "needle-slug", epic: "auth", sprint: "s4" })];

		const answer = buildRoadmap({ tasks, sprints, epics: [makeEpic("auth")] });

		expect(JSON.stringify(answer)).not.toContain("needle-slug");
	});

	it("does not mutate its input", () => {
		const input = {
			tasks: [makeTask({ slug: "a", epic: "auth", sprint: "s4" })],
			sprints: [...sprints].reverse(),
			epics: [makeEpic("auth")],
		};
		const before = JSON.stringify(input);

		buildRoadmap(input);

		expect(JSON.stringify(input)).toBe(before);
	});
});
