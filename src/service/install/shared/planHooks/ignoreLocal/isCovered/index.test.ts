import { describe, expect, it } from "vitest";
import isCovered from "./index.js";

const EQUIVALENTS = [
	".claude/settings.local.json",
	"/.claude/settings.local.json",
	"**/.claude/settings.local.json",
	".claude/",
	"/.claude/",
];

describe("isCovered", () => {
	it.each([null, ""])("is false for %j text", (text) => {
		expect(isCovered({ text })).toBe(false);
	});

	it.each(EQUIVALENTS)("is true for the equivalent %s alone", (line) => {
		expect(isCovered({ text: `${line}\n` })).toBe(true);
	});

	it.each(EQUIVALENTS)("is true for %s with surrounding whitespace", (line) => {
		expect(isCovered({ text: `node_modules\n  ${line}\t\n` })).toBe(true);
	});

	it.each(EQUIVALENTS)("is true for %s with CRLF line endings", (line) => {
		expect(isCovered({ text: `node_modules\r\n${line}\r\ndist\r\n` })).toBe(true);
	});

	it.each([".claude/*.local.json", ".claude", "*.local.json"])(
		"is false for the non-equivalent %s",
		(line) => {
			expect(isCovered({ text: `${line}\n` })).toBe(false);
		},
	);

	it("is false when the equivalent only appears in a comment", () => {
		expect(isCovered({ text: "# .claude/settings.local.json\n" })).toBe(false);
	});

	it("is false when a later negation re-includes the file", () => {
		expect(
			isCovered({ text: ".claude/settings.local.json\n!.claude/settings.local.json\n" }),
		).toBe(false);
	});

	it("is false when an unrelated negation follows the equivalent", () => {
		expect(isCovered({ text: ".claude/settings.local.json\n!keep.txt\n" })).toBe(false);
	});

	it("is true when an equivalent follows a negation", () => {
		expect(isCovered({ text: "!keep.txt\n.claude/settings.local.json\n" })).toBe(true);
	});
});
