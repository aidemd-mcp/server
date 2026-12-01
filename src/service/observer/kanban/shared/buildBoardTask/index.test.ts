import { describe, expect, it } from "vitest";
import buildBoardTask from "./index.js";

/** Builds a task from a mapping and body with fixed slug, column and session flag. */
function build(data: Record<string, unknown>, body = "# Title\n") {
	return buildBoardTask({ slug: "my-task", column: "todo", data, body, inSession: false });
}

describe("buildBoardTask", () => {
	it("builds the readable task from a full mapping", () => {
		expect(
			build({
				priority: "p1",
				type: "feature",
				tags: ["a"],
				updated: "2026-11-22T11:30:00",
				created: "2026-11-20T09:00:00",
				sprint: "s1",
				epic: "auth",
				"blocked-by": ["x"],
				related: "y",
				target: "2026-12-01",
			}),
		).toEqual({
			state: "readable",
			slug: "my-task",
			column: "todo",
			title: "Title",
			priority: "p1",
			type: "feature",
			tags: ["a"],
			updated: "2026-11-22T11:30:00",
			created: "2026-11-20T09:00:00",
			inSession: false,
			sprint: "s1",
			epic: "auth",
			blockedBy: ["x"],
			related: ["y"],
			target: "2026-12-01",
		});
	});

	it("leaves out every optional field when absent and defaults the priority", () => {
		expect(build({}, "no heading")).toEqual({
			state: "readable",
			slug: "my-task",
			column: "todo",
			title: "my-task",
			priority: "p2",
			tags: [],
			inSession: false,
		});
	});

	it("renders YAML dates", () => {
		expect(
			build({ updated: new Date("2026-11-22T11:30:00Z"), created: new Date("2026-11-20T09:00:00Z"), target: new Date("2026-12-01T00:00:00Z") }),
		).toMatchObject({
			updated: "2026-11-22T11:30:00",
			created: "2026-11-20T09:00:00",
			target: "2026-12-01",
		});
	});

	it("takes the title from the first # line of the body, CRLF included", () => {
		expect(build({}, "intro\r\n# Real title  \r\nmore")).toMatchObject({ title: "Real title" });
	});

	it("passes the session flag and column through", () => {
		expect(buildBoardTask({ slug: "s", column: "archive", data: {}, body: "", inSession: true })).toMatchObject({
			column: "archive",
			inSession: true,
		});
	});
});
