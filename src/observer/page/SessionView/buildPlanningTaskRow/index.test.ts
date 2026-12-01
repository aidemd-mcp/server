import { describe, expect, it } from "vitest";
import type { BoardTask } from "@/types/index.js";
import buildPlanningTaskRow from "./index.js";

const readable: BoardTask = { state: "readable", slug: "fix-login", column: "todo", title: "Fix the login bug", priority: "p1", tags: [], inSession: false, epic: "auth", marks: ["duplicated"] };
const unreadable: BoardTask = { state: "unreadable", slug: "broken-note", column: "backlog", reason: "frontmatter is not valid YAML", inSession: false, marks: ["unknown-epic"] };

describe("buildPlanningTaskRow", () => {
	it("gives a readable note its title, priority, epic and marks, with no sprint badge", () => {
		expect(buildPlanningTaskRow({ task: readable })).toEqual({ slug: "fix-login", title: "Fix the login bug", priority: "p1", epic: "auth", chips: ["Duplicate"], unreadable: null, sprint: null });
	});

	it("keeps an unreadable note's slug as its title and carries the reason", () => {
		expect(buildPlanningTaskRow({ task: unreadable })).toEqual({ slug: "broken-note", title: "broken-note", priority: null, epic: null, chips: ["Unknown epic"], unreadable: "frontmatter is not valid YAML", sprint: null });
	});
});
