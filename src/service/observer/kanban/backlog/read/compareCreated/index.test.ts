import { describe, expect, it } from "vitest";
import compareCreated from "@/service/observer/kanban/backlog/read/compareCreated/index.js";
import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/** A readable task, with `created` when given. */
function makeTask(slug: string, created?: string): BoardTask {
	return { state: "readable", slug, column: "backlog", title: slug, priority: "p2", tags: [], inSession: false, ...(created !== undefined ? { created } : {}) };
}

/** An unreadable note. */
function makeBroken(slug: string): BoardTask {
	return { state: "unreadable", slug, column: "backlog", reason: "x", inSession: false };
}

/** The slugs of the tasks in sorted order. */
function order(tasks: BoardTask[]): string[] {
	return [...tasks].sort(compareCreated).map((task) => task.slug);
}

describe("compareCreated", () => {
	it("puts the newest created first", () => {
		expect(order([makeTask("old", "2026-01-01"), makeTask("new", "2026-11-30"), makeTask("mid", "2026-06-15")])).toEqual(["new", "mid", "old"]);
	});

	it("orders a time stamp by its date and time", () => {
		expect(order([makeTask("a", "2026-11-30T08:00:00"), makeTask("b", "2026-11-30T17:00:00")])).toEqual(["b", "a"]);
	});

	it("puts tasks without a usable created, and unreadable notes, after every dated one", () => {
		expect(order([makeBroken("broken"), makeTask("none"), makeTask("text", "yesterday"), makeTask("dated", "2026-01-01")])).toEqual(["dated", "broken", "none", "text"]);
	});

	it("breaks ties by slug", () => {
		expect(order([makeTask("b", "2026-11-30"), makeTask("a", "2026-11-30")])).toEqual(["a", "b"]);
	});

	it("breaks a tie between tasks with none by slug", () => {
		expect(order([makeTask("z"), makeBroken("m"), makeTask("a")])).toEqual(["a", "m", "z"]);
	});
});
