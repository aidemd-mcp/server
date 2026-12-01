import { describe, expect, it } from "vitest";
import describeSprint from "./index.js";

const UNREADABLE = [{ name: "broken", reason: "bad dates" }];

describe("describeSprint", () => {
	it.each([
		["closed", "Closed"],
		["missing", "No such sprint"],
		["unknown-status", "Unknown status"],
	] as const)("words %s as %s", (reason, word) => {
		expect(describeSprint({ reason, name: "s", unreadableSprints: UNREADABLE })).toBe(word);
	});

	it("gives an unreadable note's own reason", () => {
		expect(describeSprint({ reason: "unreadable", name: "broken", unreadableSprints: UNREADABLE })).toBe("bad dates");
	});

	it("still words an unreadable note the read did not explain", () => {
		expect(describeSprint({ reason: "unreadable", name: "other", unreadableSprints: UNREADABLE })).toBe("Unreadable sprint note");
	});
});
