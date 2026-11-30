import { describe, expect, it } from "vitest";
import readFrontmatter from "./index.js";

describe("readFrontmatter", () => {
	it("returns the mapping and the body after the block", () => {
		expect(readFrontmatter("---\na: 1\nb: x\n---\n# Title\ntext\n")).toEqual({
			state: "ok",
			data: { a: 1, b: "x" },
			body: "# Title\ntext\n",
		});
	});

	it("reads a block with nothing after it as an empty body", () => {
		expect(readFrontmatter("---\na: 1\n---")).toEqual({ state: "ok", data: { a: 1 }, body: "" });
	});

	it("parses CRLF the same as LF", () => {
		const lf = readFrontmatter("---\na: 1\n---\nbody\n");
		const crlf = readFrontmatter("---\r\na: 1\r\n---\r\nbody\r\n");
		expect(crlf).toMatchObject({ state: "ok", data: { a: 1 } });
		expect(lf).toMatchObject({ state: "ok", data: { a: 1 } });
	});

	it.each([
		["no block", "# Title\n", "no frontmatter"],
		["a list", "---\n- a\n---\n", "frontmatter is not a mapping"],
		["a scalar", "---\njust text\n---\n", "frontmatter is not a mapping"],
		["an empty block", "---\n\n---\n", "frontmatter is not a mapping"],
	])("is an error for %s", (_name, markdown, reason) => {
		expect(readFrontmatter(markdown)).toEqual({ state: "error", reason });
	});

	it("is an error carrying the parser message for broken YAML", () => {
		const result = readFrontmatter("---\npriority: [p1\n---\n");
		expect(result.state).toBe("error");
		expect(result.state === "error" && result.reason).toMatch(/^frontmatter does not parse: .+/);
	});
});
