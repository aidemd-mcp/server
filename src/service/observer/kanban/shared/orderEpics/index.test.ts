import { describe, expect, it } from "vitest";
import orderEpics from "@/service/observer/kanban/shared/orderEpics/index.js";
import type { BoardTask, EpicEntry, ReadableTask, SprintNote } from "@/service/observer/kanban/types/index.js";

/** A readable epic entry. */
function makeEpic(slug: string): EpicEntry {
	return { state: "readable", slug, title: slug, status: "open", done: 0, total: 0, derived: "backlog" };
}

/** A readable task naming an epic and, optionally, a sprint. */
function makeTask(slug: string, epic: string, sprint?: string): ReadableTask {
	return {
		state: "readable",
		slug,
		column: "todo",
		title: slug,
		priority: "p2",
		tags: [],
		inSession: false,
		epic,
		...(sprint !== undefined ? { sprint } : {}),
	};
}

/** A readable sprint note, dated when both sides are given. */
function makeSprint(name: string, start?: string, end?: string): SprintNote {
	return {
		state: "readable",
		name,
		status: "planned",
		...(start !== undefined ? { start } : {}),
		...(end !== undefined ? { end } : {}),
	};
}

describe("orderEpics", () => {
	const sprints = [
		makeSprint("s1", "2026-01-01", "2026-01-14"),
		makeSprint("s2", "2026-02-01", "2026-02-14"),
		makeSprint("s3", "2026-01-01", "2026-03-01"),
		makeSprint("undated"),
	];

	it("spans each epic over the earliest start and latest end of its tasks' dated sprints", () => {
		const [ordered] = orderEpics({
			epics: [makeEpic("a")],
			tasks: [makeTask("t1", "a", "s2"), makeTask("t2", "a", "s1")],
			sprints,
		});

		expect(ordered.span).toEqual({ start: "2026-01-01", end: "2026-02-14" });
	});

	it("orders by start, then end on a tie, then slug", () => {
		const result = orderEpics({
			epics: [makeEpic("late"), makeEpic("wide"), makeEpic("narrow"), makeEpic("twin-b"), makeEpic("twin-a")],
			tasks: [
				makeTask("t1", "late", "s2"),
				makeTask("t2", "wide", "s3"),
				makeTask("t3", "narrow", "s1"),
				makeTask("t4", "twin-b", "s1"),
				makeTask("t5", "twin-a", "s1"),
			],
			sprints,
		});

		expect(result.map((entry) => entry.epic.slug)).toEqual(["narrow", "twin-a", "twin-b", "wide", "late"]);
	});

	it("puts epics with no dated sprint after the dated ones, by slug", () => {
		const result = orderEpics({
			epics: [makeEpic("z-none"), makeEpic("a-undated"), makeEpic("dated"), makeEpic("m-missing")],
			tasks: [makeTask("t1", "a-undated", "undated"), makeTask("t2", "dated", "s1"), makeTask("t3", "m-missing", "ghost")],
			sprints,
		});

		expect(result.map((entry) => [entry.epic.slug, entry.span])).toEqual([
			["dated", { start: "2026-01-01", end: "2026-01-14" }],
			["a-undated", null],
			["m-missing", null],
			["z-none", null],
		]);
	});

	it("counts archived tasks and never takes a target as a span", () => {
		const archived: ReadableTask = { ...makeTask("old", "a", "s1"), column: "archive", target: "2020-01-01" };

		const [ordered] = orderEpics({ epics: [makeEpic("a")], tasks: [archived], sprints });

		expect(ordered.span).toEqual({ start: "2026-01-01", end: "2026-01-14" });
	});

	it("does not mutate the epics it is given", () => {
		const epics = [makeEpic("b"), makeEpic("a")];

		orderEpics({ epics, tasks: [], sprints: [] });

		expect(epics.map((epic) => epic.slug)).toEqual(["b", "a"]);
	});
});
