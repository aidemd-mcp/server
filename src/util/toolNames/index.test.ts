import { describe, it, expect } from "vitest";
import toolNames from "./index.js";

describe("toolNames", () => {
	it("starts every entry with aide_", () => {
		for (const name of toolNames) {
			expect(name.startsWith("aide_")).toBe(true);
		}
	});

	it("lists no name twice", () => {
		expect(new Set(toolNames).size).toBe(toolNames.length);
	});

	it("does not list unknown, the payload's catch-all key", () => {
		expect((toolNames as readonly string[]).includes("unknown")).toBe(false);
	});
});
