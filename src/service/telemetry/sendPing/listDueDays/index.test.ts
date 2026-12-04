import { describe, it, expect } from "vitest";
import listDueDays from "./index.js";

const TODAY = "2026-12-10";

describe("listDueDays", () => {
	it("returns all seven finished days, oldest first, when both bounds are null", () => {
		expect(listDueDays({ today: TODAY, lastHandledDay: null, enabledSince: null })).toEqual([
			"2026-12-03",
			"2026-12-04",
			"2026-12-05",
			"2026-12-06",
			"2026-12-07",
			"2026-12-08",
			"2026-12-09",
		]);
	});

	it("never includes today", () => {
		expect(listDueDays({ today: TODAY, lastHandledDay: null, enabledSince: null })).not.toContain(TODAY);
	});

	it("returns exactly the last 7 days when lastHandledDay is 11 days back", () => {
		const days = listDueDays({ today: TODAY, lastHandledDay: "2026-11-29", enabledSince: null });
		expect(days).toHaveLength(7);
		expect(days[0]).toBe("2026-12-03");
		expect(days[6]).toBe("2026-12-09");
	});

	it("returns nothing when enabledSince is yesterday", () => {
		expect(listDueDays({ today: TODAY, lastHandledDay: null, enabledSince: "2026-12-09" })).toEqual([]);
	});

	it("returns nothing when enabledSince is today", () => {
		expect(listDueDays({ today: TODAY, lastHandledDay: null, enabledSince: TODAY })).toEqual([]);
	});

	it("returns the 2 days after enabledSince when it is 3 days ago", () => {
		expect(listDueDays({ today: TODAY, lastHandledDay: null, enabledSince: "2026-12-07" })).toEqual([
			"2026-12-08",
			"2026-12-09",
		]);
	});

	it("returns nothing when lastHandledDay is yesterday", () => {
		expect(listDueDays({ today: TODAY, lastHandledDay: "2026-12-09", enabledSince: null })).toEqual([]);
	});

	it("returns nothing when lastHandledDay is later than every candidate", () => {
		expect(listDueDays({ today: TODAY, lastHandledDay: "2026-12-20", enabledSince: null })).toEqual([]);
	});

	it("applies the later of the two bounds", () => {
		expect(listDueDays({ today: TODAY, lastHandledDay: "2026-12-05", enabledSince: "2026-12-07" })).toEqual([
			"2026-12-08",
			"2026-12-09",
		]);
		expect(listDueDays({ today: TODAY, lastHandledDay: "2026-12-07", enabledSince: "2026-12-05" })).toEqual([
			"2026-12-08",
			"2026-12-09",
		]);
	});

	it.each([
		["month boundary", "2026-03-03", ["2026-02-24", "2026-02-25", "2026-02-26", "2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"]],
		["year boundary", "2027-01-03", ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]],
		["leap day", "2028-03-02", ["2028-02-24", "2028-02-25", "2028-02-26", "2028-02-27", "2028-02-28", "2028-02-29", "2028-03-01"]],
	])("crosses a %s", (_label, today, expected) => {
		expect(listDueDays({ today, lastHandledDay: null, enabledSince: null })).toEqual(expected);
	});
});
