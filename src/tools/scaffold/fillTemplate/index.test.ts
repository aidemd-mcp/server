import { describe, it, expect } from "vitest";
import fillTemplate from "./index.js";
import parseFrontmatter from "@/util/parseFrontmatter/index.js";

const TEMPLATE = `---
scope: <module path>
alignment: unreviewed
approval: proposed
description: <one-line purpose statement>
intent: >
  <what this module does and the conditions of success>
outcomes:
  desired:
    - <observable success criterion>
  undesired:
    - <failure mode that looks correct but violates the intent>
---

## Context

Body text that must never change.
`;

const AWKWARD = [
	'say "hi"',
	"it's here",
	"a: b",
	"a #b",
	"# x",
	"- a",
	"line one\nline two",
	"line one\r\nline two",
	"ends with a break\n",
	"  leading and trailing  ",
	"before\n---\nafter",
	"back\\slash",
	"true",
	"12",
	"",
	"A long sentence ".repeat(19).trim() + ".",
	"café naïve 日本語のテキスト 🚀",
	" starts with a non-breaking space",
	"ends with a non-breaking space ",
];

/** A template line that is neither a field the caller can fill nor part of one. */
const UNFILLED_LINES = ["alignment: unreviewed", "approval: proposed"];

describe("fillTemplate", () => {
	it("returns the template byte-identical when nothing is passed", () => {
		expect(fillTemplate({ template: TEMPLATE, frontmatter: {} })).toBe(TEMPLATE);
		expect(fillTemplate({ template: TEMPLATE, frontmatter: { outcomes: {} } })).toBe(TEMPLATE);
	});

	it("changes only the passed field and leaves the body and every other line identical", () => {
		const filled = fillTemplate({ template: TEMPLATE, frontmatter: { description: "Scores leads." } });

		expect(filled).toBe(TEMPLATE.replace("description: <one-line purpose statement>", "description: Scores leads."));
		for (const line of UNFILLED_LINES) expect(filled).toContain(line);
		expect(filled.endsWith("## Context\n\nBody text that must never change.\n")).toBe(true);
	});

	it("writes every field passed and keeps the spec unreviewed and proposed", () => {
		const filled = fillTemplate({
			template: TEMPLATE,
			frontmatter: {
				scope: "src/module",
				description: "Does a thing.",
				intent: "Does a thing under conditions.",
				outcomes: { desired: ["works", "is fast"], undesired: ["looks right but is not"] },
			},
		});

		expect(parseFrontmatter(filled).frontmatter).toEqual({
			scope: "src/module",
			description: "Does a thing.",
			intent: "Does a thing under conditions.",
			outcomes: { desired: ["works", "is fast"], undesired: ["looks right but is not"] },
		});
		for (const line of UNFILLED_LINES) expect(filled).toContain(line);
	});

	describe.each(AWKWARD)("awkward value %j", (value) => {
		it.each([
			["scope", { scope: value }, (fm: ReturnType<typeof read>) => fm.scope],
			["description", { description: value }, (fm: ReturnType<typeof read>) => fm.description],
			["intent", { intent: value }, (fm: ReturnType<typeof read>) => fm.intent],
			["outcomes.desired", { outcomes: { desired: [value] } }, (fm: ReturnType<typeof read>) => fm.outcomes?.desired],
			[
				"outcomes.undesired",
				{ outcomes: { undesired: ["first", value] } },
				(fm: ReturnType<typeof read>) => fm.outcomes?.undesired,
			],
		])("reads back exactly from %s", (field, frontmatter, pick) => {
			const filled = fillTemplate({ template: TEMPLATE, frontmatter });
			const expected = field.startsWith("outcomes.undesired") ? ["first", value] : field.startsWith("outcomes") ? [value] : value;

			expect(pick(read(filled))).toEqual(expected);
			expect(filled.endsWith("## Context\n\nBody text that must never change.\n")).toBe(true);
		});
	});

	it("leaves the undesired placeholder when only outcomes.desired is passed", () => {
		const filled = fillTemplate({ template: TEMPLATE, frontmatter: { outcomes: { desired: ["works"] } } });

		expect(read(filled).outcomes).toEqual({
			desired: ["works"],
			undesired: ["<failure mode that looks correct but violates the intent>"],
		});
	});

	it("leaves out a field the template has no key for", () => {
		const template = "---\nstatus: proposed\ndescription: <one-line summary>\n---\n\n# Body\n";

		const filled = fillTemplate({ template, frontmatter: { scope: "x", intent: "y", description: "z" } });

		expect(filled).toBe("---\nstatus: proposed\ndescription: z\n---\n\n# Body\n");
	});

	it("returns a template with no frontmatter unchanged", () => {
		const template = "# Research\n\n## Sources\n";

		expect(fillTemplate({ template, frontmatter: { description: "x" } })).toBe(template);
	});

	it("keeps CRLF line endings when the template uses them", () => {
		const template = TEMPLATE.replace(/\n/g, "\r\n");

		const filled = fillTemplate({ template, frontmatter: { description: "Scores leads." } });

		expect(filled).toBe(template.replace("description: <one-line purpose statement>", "description: Scores leads."));
	});
});

/** Reads the frontmatter back the way every other tool does. */
function read(text: string) {
	const { frontmatter } = parseFrontmatter(text);
	if (frontmatter === null) throw new Error("filled template lost its frontmatter");
	return frontmatter;
}
