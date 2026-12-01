import { describe, expect, it } from "vitest";
import toLocalDay from "./index.js";

describe("toLocalDay", () => {
	it.each([
		["late evening stays that local day", new Date(2026, 11, 1, 23, 30), "2026-12-01"],
		["just after midnight is the new day", new Date(2026, 11, 2, 0, 5), "2026-12-02"],
		["the last day of a year", new Date(2026, 11, 31, 23, 59), "2026-12-31"],
		["the first day of the next year", new Date(2027, 0, 1, 0, 0), "2027-01-01"],
		["a leap day", new Date(2028, 1, 29, 12, 0), "2028-02-29"],
	])("%s", (_name, now, expected) => {
		expect(toLocalDay(now)).toBe(expected);
	});
});
