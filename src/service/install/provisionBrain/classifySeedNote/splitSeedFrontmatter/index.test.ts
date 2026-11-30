import { describe, it, expect } from "vitest";
import splitSeedFrontmatter from "./index.js";

describe("splitSeedFrontmatter", () => {
	it("returns what follows the closing --- line", () => {
		expect(splitSeedFrontmatter("---\ntags:\n  - tasks\n---\n# Title\n\nBody\n")).toBe("# Title\n\nBody\n");
	});

	it("normalizes CRLF and drops leading blank lines before looking for the block", () => {
		expect(splitSeedFrontmatter("\r\n\r\n---\r\ntags: x\r\n---\r\n# Title\r\n")).toBe("# Title\n");
	});

	it("keeps a later --- rule in the body", () => {
		expect(splitSeedFrontmatter("---\na: b\n---\n# Title\n\n---\n\nTail")).toBe("# Title\n\n---\n\nTail");
	});

	it.each([
		["text with no frontmatter", "# Title\n\nBody\n"],
		["an unclosed frontmatter block", "---\ntags: x\n# Title\n"],
		["a --- that is not on the first line", "Intro\n---\na: b\n---\nBody"],
		["an empty string", ""],
	])("returns %s unchanged", (_label, text) => {
		expect(splitSeedFrontmatter(text)).toBe(text);
	});
});
