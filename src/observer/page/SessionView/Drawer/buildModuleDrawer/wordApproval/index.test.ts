import { describe, expect, it } from "vitest";
import wordApproval from "./index.js";

describe("wordApproval", () => {
	it.each([
		["proposed", "proposed"],
		["approved", "approved"],
		["unreadable", "approval unreadable"],
	] as const)("words %s as %s", (approval, word) => {
		expect(wordApproval({ approval })).toBe(word);
	});

	it("is null when the module has no spec", () => {
		expect(wordApproval({ approval: undefined })).toBeNull();
	});
});
