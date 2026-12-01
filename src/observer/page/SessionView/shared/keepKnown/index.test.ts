import { describe, expect, it } from "vitest";
import keepKnown from "./index.js";

describe("keepKnown", () => {
	it("keeps the choices that are still options, in the order chosen", () => {
		expect(keepKnown({ chosen: ["b", "a"], options: ["a", "b", "c"] })).toEqual(["b", "a"]);
	});

	it("drops a choice whose option left the read", () => {
		expect(keepKnown({ chosen: ["a", "gone"], options: ["a", "b"] })).toEqual(["a"]);
	});

	it("leaves nothing, meaning all, when every choice left", () => {
		expect(keepKnown({ chosen: ["x", "y"], options: ["a"] })).toEqual([]);
	});

	it("keeps the empty-string No epic choice when it is an option", () => {
		expect(keepKnown({ chosen: ["", "gone"], options: ["a", ""] })).toEqual([""]);
	});
});
