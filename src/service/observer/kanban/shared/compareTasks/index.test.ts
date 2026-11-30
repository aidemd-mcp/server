import { describe, expect, it } from "vitest";
import compareTasks from "./index.js";
import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/** Builds a readable task with the fields the ordering reads. */
function makeTask(slug: string, priority: "p0" | "p1" | "p2" | "p3", updated?: string): BoardTask {
	return { state: "readable", slug, column: "todo", title: slug, priority, tags: [], inSession: false, ...(updated ? { updated } : {}) };
}

const unreadable: BoardTask = { state: "unreadable", slug: "bad", column: "todo", reason: "no frontmatter", inSession: false };

/** Sorts a copy and returns the slugs. */
function order(tasks: BoardTask[]): string[] {
	return [...tasks].sort(compareTasks).map((task) => task.slug);
}

describe("compareTasks", () => {
	it("puts p0 first and unreadable notes after p3", () => {
		expect(order([unreadable, makeTask("c", "p3"), makeTask("a", "p0"), makeTask("b", "p2")])).toEqual(["a", "b", "c", "bad"]);
	});

	it("orders equal priorities by newest updated first, missing last", () => {
		expect(order([makeTask("none", "p2"), makeTask("old", "p2", "2026-01-01"), makeTask("new", "p2", "2026-02-01")])).toEqual([
			"new",
			"old",
			"none",
		]);
	});

	it("falls back to the slug", () => {
		expect(order([makeTask("b", "p2", "2026-01-01"), makeTask("a", "p2", "2026-01-01")])).toEqual(["a", "b"]);
	});
});
