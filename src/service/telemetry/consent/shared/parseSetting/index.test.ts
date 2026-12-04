import { describe, it, expect } from "vitest";
import parseSetting from "./index.js";

const defaults = {
	version: 1,
	noticeShownAt: null,
	enabled: false,
	enabledSince: null,
	disabledBy: null,
	installId: null,
	lastHandledDay: null,
};

const full = {
	version: 1,
	noticeShownAt: "2026-12-01T10:02:11.000Z",
	enabled: true,
	enabledSince: "2026-12-01",
	disabledBy: null,
	installId: "8b0c5f0e-3c1e-4a57-9b1d-2f1f6e0a4c3d",
	lastHandledDay: "2026-12-02",
};

describe("parseSetting", () => {
	it.each([
		["null (missing file)", null],
		["garbage", "not json at all"],
		["empty text", ""],
		["an empty object", "{}"],
		["an array", "[]"],
		["JSON null", "null"],
		["version 2", JSON.stringify({ ...full, version: 2 })],
		["a bad UUID", JSON.stringify({ ...full, installId: "not-a-uuid" })],
		["an impossible date", JSON.stringify({ ...full, enabledSince: "2026-02-30" })],
		["an impossible lastHandledDay", JSON.stringify({ ...full, lastHandledDay: "2026-13-01" })],
		["a non-ISO noticeShownAt", JSON.stringify({ ...full, noticeShownAt: "yesterday" })],
		["an unknown disabledBy", JSON.stringify({ ...full, disabledBy: "someone" })],
		["a non-boolean enabled", JSON.stringify({ ...full, enabled: "yes" })],
		["a missing field", JSON.stringify({ ...full, installId: undefined })],
	])("reads %s as the defaults", (_name, text) => {
		expect(parseSetting(text)).toEqual(defaults);
	});

	it("round-trips a full valid file unchanged", () => {
		expect(parseSetting(JSON.stringify(full))).toEqual(full);
	});

	it.each(["user", "do-not-track", "aidemd-disabled"] as const)("accepts disabledBy %s", (disabledBy) => {
		const setting = { ...full, enabled: false, disabledBy };

		expect(parseSetting(JSON.stringify(setting))).toEqual(setting);
	});

	it("accepts a file that was never enabled", () => {
		const setting = { ...defaults, noticeShownAt: "2026-12-01T10:02:11.000Z" };

		expect(parseSetting(JSON.stringify(setting))).toEqual(setting);
	});

	it("returns a fresh object each call so a caller's change never leaks into the defaults", () => {
		const first = parseSetting(null);
		first.enabled = true;

		expect(parseSetting(null)).toEqual(defaults);
	});
});
