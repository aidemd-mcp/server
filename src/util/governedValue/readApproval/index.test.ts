import { describe, expect, it } from "vitest";
import readApproval from "./index.js";

describe("readApproval", () => {
	it.each([
		{ name: "proposed", content: "---\nscope: src/x\napproval: proposed\n---\n", expected: "proposed" },
		{ name: "approved", content: "---\napproval: approved\n---\n", expected: "approved" },
		{ name: "quoted", content: '---\napproval: "proposed"\n---\n', expected: "proposed" },
		{ name: "with a trailing comment", content: "---\napproval: proposed # waiting\n---\n", expected: "proposed" },
		{ name: "not set (counts as approved)", content: "---\nscope: src/x\nalignment: aligned\n---\n", expected: "approved" },
		{ name: "no frontmatter (counts as approved)", content: "just a body\n", expected: "approved" },
		{ name: "status proposed is not approval", content: "---\nstatus: proposed\n---\n", expected: "approved" },
		{ name: "a nested approval key is ignored", content: "---\nmeta:\n  approval: proposed\n---\n", expected: "approved" },
		{ name: "a value outside the set", content: "---\napproval: sideways\n---\n", expected: "unreadable" },
		{ name: "an empty value", content: "---\napproval:\n---\n", expected: "unreadable" },
		{ name: "a duplicate key", content: "---\napproval: proposed\napproval: approved\n---\n", expected: "unreadable" },
		{ name: "broken YAML", content: "---\napproval: [oops\n---\n", expected: "unreadable" },
		{ name: "an unclosed block", content: "---\napproval: proposed\nscope: src/x\n", expected: "unreadable" },
		{ name: "a block that is not a mapping", content: "---\n- a\n- b\n---\n", expected: "unreadable" },
	])("reads $name as $expected", ({ content, expected }) => {
		expect(readApproval({ content })).toBe(expected);
	});

	it("reads content that could not be read (null) as unreadable", () => {
		expect(readApproval({ content: null })).toBe("unreadable");
	});
});
