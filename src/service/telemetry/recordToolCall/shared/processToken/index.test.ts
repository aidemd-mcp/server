import { describe, it, expect, vi } from "vitest";

describe("processToken", () => {
	it("returns the same uuid for every call in one process", async () => {
		const { default: processToken } = await import("./index.js");

		const first = processToken();

		expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
		expect(processToken()).toBe(first);
	});

	it("draws a different token in a fresh process", async () => {
		const { default: processToken } = await import("./index.js");
		const first = processToken();
		vi.resetModules();

		const { default: freshProcessToken } = await import("./index.js");

		expect(freshProcessToken()).not.toBe(first);
	});

	it("is not the pid", async () => {
		const { default: processToken } = await import("./index.js");

		expect(processToken()).not.toContain(String(process.pid));
	});
});
