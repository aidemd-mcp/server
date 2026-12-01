import { describe, expect, it } from "vitest";
import toDayNumber from "../toDayNumber/index.js";
import toDayText from "./index.js";

describe("toDayText", () => {
	it.each([
		[0, "1970-01-01"],
		[-1, "1969-12-31"],
		[11017, "2000-03-01"],
	])("writes day %i as %s", (day, expected) => {
		expect(toDayText(day)).toBe(expected);
	});

	it.each(["2026-12-31", "2027-01-01", "2028-02-29", "2026-02-28"])("round-trips %s", (day) => {
		expect(toDayText(toDayNumber(day))).toBe(day);
	});
});
