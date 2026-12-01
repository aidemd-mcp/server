import { describe, expect, it } from "vitest";
import parseTaskHead from "./index.js";
import parseTaskNote from "@/service/observer/kanban/shared/parseTaskNote/index.js";

/** Wraps a frontmatter block and body into a note. */
function makeNote(frontmatter: string, body = "# Title\n"): string {
	return `---\n${frontmatter}\n---\n${body}`;
}

describe("parseTaskHead", () => {
	it.each([
		["a scanner-friendly note", makeNote("priority: p1\ntype: feature\nsprint: s1\nepic: auth\ntags: [a, b]\nupdated: 2026-11-01")],
		["the create guide template", makeNote("project: x\npriority: p0\nblocked-by: [a, b]\nrelated: [c]\ntarget: 2026-12-15\nupdated: 2026-11-29T09:30:00")],
		["quoted values", makeNote("priority: 'p3'\ntype: \"bug\"\ntags: ['x']")],
		["a block-list note", makeNote("priority: p2\ntags:\n  - a\n  - b\nblocked-by:\n- x")],
		["a CRLF note", makeNote("priority: p1\r\nepic: auth", "# Title\r\nbody").replace(/\n/g, "\r\n")],
		["a note with no body", "---\npriority: p1\n---"],
		["a YAML-only shape (comment)", makeNote("# comment\npriority: p1")],
		["a YAML-only shape (number and boolean)", makeNote("priority: p1\nflag: true\ncount: 3")],
		["a YAML-only shape (nested mapping)", makeNote("priority: p1\nmeta:\n  a: b")],
		["a YAML-only shape (null tags)", makeNote("priority: p1\ntags:")],
		["a duplicate key", makeNote("priority: p1\npriority: p2")],
		["a YAML date", makeNote("priority: p1\ntarget: 2026-12-15\nupdated: 2026-11-29")],
		["a created date", makeNote("priority: p1\ncreated: 2026-11-22")],
		["a created timestamp", makeNote("priority: p1\ncreated: 2026-11-22T10:00:00\nupdated: 2026-11-29T09:30:00")],
		["a quoted created string", makeNote("priority: p1\ncreated: '2026-11-22T10:00'")],
		["no created", makeNote("priority: p1")],
		["no frontmatter", "# Just a title\n"],
		["an unparseable block", makeNote("a: [unclosed")],
		["a block that is not a mapping", makeNote("- a\n- b")],
		["an empty block", "---\n\n---\nbody"],
		["a missing title", makeNote("priority: p1", "no heading here\n")],
		["an unknown priority", makeNote("priority: urgent")],
		["a wrong-typed sprint", makeNote("sprint: 4\nepic: [a]")],
	])("matches parseTaskNote for %s", (_name, markdown) => {
		for (const inSession of [false, true]) {
			expect(parseTaskHead({ slug: "my-task", column: "archive", markdown, inSession })).toEqual(
				parseTaskNote({ slug: "my-task", column: "archive", markdown, inSession }),
			);
		}
	});

	it("reads a flat note into a readable task", () => {
		expect(parseTaskHead({ slug: "t", column: "todo", markdown: makeNote("priority: p1\nepic: auth\nblocked-by: [x]"), inSession: false })).toEqual({
			state: "readable",
			slug: "t",
			column: "todo",
			title: "Title",
			priority: "p1",
			tags: [],
			inSession: false,
			epic: "auth",
			blockedBy: ["x"],
		});
	});
});
