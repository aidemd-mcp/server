import { describe, expect, it } from "vitest";
import locate from "../locate/index.js";
import locateReplace from "./index.js";

/** Locates the block of the content and returns its lines. */
function linesOf(content: string) {
	const block = locate(content);
	if (block === null) throw new Error("expected a block");
	return block.lines;
}

describe("locateReplace", () => {
	it("replaces the one line that holds a single-line value", () => {
		const content = "---\nscope: src/x\nstatus: approved\n---\n";
		const edit = locateReplace({ lines: linesOf(content), index: 1, key: "status" });
		if (edit.kind !== "replace") throw new Error("expected replace");
		expect(content.slice(edit.start, edit.end)).toBe("status: approved");
	});

	it.each([
		{ name: "a folded block scalar", content: "---\nstatus: >\n  approved\nintent: x\n---\n" },
		{ name: "a literal block scalar", content: "---\nstatus: |\n  approved\nintent: x\n---\n" },
		{ name: "an indented continuation", content: "---\nstatus:\n  approved\nintent: x\n---\n" },
	])("answers multi-line for $name", ({ content }) => {
		expect(locateReplace({ lines: linesOf(content), index: 0, key: "status" })).toEqual({
			kind: "none",
			reason: "multi-line",
		});
	});

	it("answers multi-line when no line sits at the index", () => {
		expect(locateReplace({ lines: linesOf("---\nstatus: approved\n---\n"), index: -1, key: "status" })).toEqual({
			kind: "none",
			reason: "multi-line",
		});
	});

	it("ignores a trailing comment and keeps the line's own span", () => {
		const content = "---\nstatus: approved # note\n---\n";
		const edit = locateReplace({ lines: linesOf(content), index: 0, key: "status" });
		if (edit.kind !== "replace") throw new Error("expected replace");
		expect(content.slice(edit.start, edit.end)).toBe("status: approved # note");
	});
});
