import { describe, expect, it } from "vitest";
import toDayNumber from "./index.js";

describe("toDayNumber", () => {
	it.each([
		["1970-01-01", 0],
		["1970-01-02", 1],
		["1969-12-31", -1],
		["2000-03-01", 11017],
	])("counts %s as day %i", (day, expected) => {
		expect(toDayNumber(day)).toBe(expected);
	});

	it("counts the leap day of 2028 between its neighbours", () => {
		expect(toDayNumber("2028-03-01") - toDayNumber("2028-02-28")).toBe(2);
		expect(toDayNumber("2027-03-01") - toDayNumber("2027-02-28")).toBe(1);
	});

	it("counts one day across a year end", () => {
		expect(toDayNumber("2027-01-01") - toDayNumber("2026-12-31")).toBe(1);
	});
});
