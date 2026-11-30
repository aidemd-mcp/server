import { describe, expect, it } from "vitest";
import formatSprintDates from "./index.js";

describe("formatSprintDates", () => {
	it("words both days without a year or a leading zero", () => {
		expect(formatSprintDates({ start: "2026-11-23", end: "2026-12-06" })).toBe("23 Nov – 6 Dec");
	});

	it("puts a question mark for the side that is missing", () => {
		expect(formatSprintDates({ start: "2026-11-23" })).toBe("23 Nov – ?");
		expect(formatSprintDates({ end: "2026-12-06" })).toBe("? – 6 Dec");
	});

	it("gives no line when both are missing", () => {
		expect(formatSprintDates({})).toBeNull();
	});

	it("keeps a value that is not a date as it came", () => {
		expect(formatSprintDates({ start: "next week", end: "2026-13-01" })).toBe("next week – 2026-13-01");
	});
});
