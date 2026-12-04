import { describe, it, expect } from "vitest";
import isDate from "./index.js";

describe("isDate", () => {
	it.each(["2026-12-03", "2028-02-29", "0001-01-01", "2026-12-31", "2026-01-01"])(
		"accepts the real date %s",
		(value) => {
			expect(isDate(value)).toBe(true);
		},
	);

	it.each(["2026-02-30", "2026-13-01", "2026-00-10", "2026-04-31", "2027-02-29", "2026-12-00"])(
		"rejects the impossible date %s",
		(value) => {
			expect(isDate(value)).toBe(false);
		},
	);

	it.each(["2026-1-01", "26-12-03", "2026-12-3", "2026/12/03", " 2026-12-03", "2026-12-03 ", "2026-12-03T00:00:00Z", "20261203"])(
		"rejects the wrongly written %j",
		(value) => {
			expect(isDate(value)).toBe(false);
		},
	);

	it.each(["", "tally", ".DS_Store", "telemetry", "abcd-ef-gh"])("rejects the non-date %j", (value) => {
		expect(isDate(value)).toBe(false);
	});
});
