import { describe, expect, it } from "vitest";
import formatDay from "./index.js";

describe("formatDay", () => {
	it.each([
		["2026-12-06", "2026-11-30", "6 Dec"],
		["2027-01-04", "2026-11-30", "4 Jan 2027"],
		["2025-12-31", "2026-01-01", "31 Dec 2025"],
		["2026-01-01", "2026-12-31", "1 Jan"],
	])("writes %s on %s as %s", (day, today, expected) => {
		expect(formatDay({ day, today })).toBe(expected);
	});
});
