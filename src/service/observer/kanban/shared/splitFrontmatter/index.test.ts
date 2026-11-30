import { describe, expect, it } from "vitest";
import splitFrontmatter from "./index.js";

describe("splitFrontmatter", () => {
	it("splits the block from the body", () => {
		expect(splitFrontmatter("---\na: 1\nb: 2\n---\n# Title\n")).toEqual({ block: "a: 1\nb: 2", body: "# Title\n" });
	});

	it("gives an empty body when the note ends at the closing line", () => {
		expect(splitFrontmatter("---\na: 1\n---")).toEqual({ block: "a: 1", body: "" });
	});

	it("accepts CRLF line endings and leading whitespace", () => {
		expect(splitFrontmatter("\n---\r\na: 1\r\n---\r\nbody")).toEqual({ block: "a: 1", body: "body" });
	});

	it.each(["", "# no frontmatter\n", "---\na: 1\n", "text\n---\na: 1\n---\n"])("returns null for %j", (markdown) => {
		expect(splitFrontmatter(markdown)).toBeNull();
	});
});
