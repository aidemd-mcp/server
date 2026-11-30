import { describe, expect, it } from "vitest";
import readLineScalar from "./index.js";

/** A line whose offsets are irrelevant to scalar reading. */
function makeLine(text: string) {
	return { text, start: 0, end: text.length, termEnd: text.length + 1 };
}

describe("readLineScalar", () => {
	it.each([
		{ text: "status: approved", key: "status", scalar: "approved" },
		{ text: "status:   spaced   ", key: "status", scalar: "spaced" },
		{ text: "approval:", key: "approval", scalar: "" },
		{ text: "scope: >", key: "scope", scalar: ">" },
	])("reads $scalar from $text", ({ text, key, scalar }) => {
		expect(readLineScalar({ line: makeLine(text), key })).toBe(scalar);
	});
});
