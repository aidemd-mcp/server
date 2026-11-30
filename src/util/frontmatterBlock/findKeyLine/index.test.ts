import { describe, expect, it } from "vitest";
import type { BlockLine } from "../types/index.js";
import findKeyLine from "./index.js";

/** Builds lines whose text is given; offsets are irrelevant to key matching. */
function makeLines(texts: string[]): BlockLine[] {
	return texts.map((text) => ({ text, start: 0, end: text.length, termEnd: text.length + 1 }));
}

describe("findKeyLine", () => {
	it("finds the first column-0 line holding the key", () => {
		const lines = makeLines(["scope: src/x", "status: approved"]);
		expect(findKeyLine({ lines, key: "status" })).toBe(1);
	});

	it("matches a key with an empty value", () => {
		expect(findKeyLine({ lines: makeLines(["approval:"]), key: "approval" })).toBe(0);
	});

	it.each([
		{ name: "an indented line", texts: ["meta:", "  approval: approved"] },
		{ name: "a quoted key", texts: ['"approval": approved'] },
		{ name: "a longer key sharing the prefix", texts: ["approvalNote: x"] },
		{ name: "no colon spacing", texts: ["approval:approved"] },
	])("does not match $name", ({ texts }) => {
		expect(findKeyLine({ lines: makeLines(texts), key: "approval" })).toBe(-1);
	});
});
