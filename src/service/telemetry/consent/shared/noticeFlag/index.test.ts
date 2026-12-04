import { describe, it, expect, vi, beforeEach } from "vitest";

beforeEach(() => {
	vi.resetModules();
});

describe("noticeFlag", () => {
	it("starts unset", async () => {
		const { default: noticeFlag } = await import("./index.js");

		expect(noticeFlag.recordedOn()).toBeNull();
	});

	it("returns the day it was marked on", async () => {
		const { default: noticeFlag } = await import("./index.js");

		noticeFlag.mark("2026-12-04");

		expect(noticeFlag.recordedOn()).toBe("2026-12-04");
	});

	it("keeps the latest mark", async () => {
		const { default: noticeFlag } = await import("./index.js");

		noticeFlag.mark("2026-12-04");
		noticeFlag.mark("2026-12-05");

		expect(noticeFlag.recordedOn()).toBe("2026-12-05");
	});
});
