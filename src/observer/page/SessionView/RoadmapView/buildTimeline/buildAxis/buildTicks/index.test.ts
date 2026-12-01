import { describe, expect, it } from "vitest";
import buildTicks from "./index.js";

describe("buildTicks", () => {
	it("weeks: months over one tick per Monday, cut at the axis ends", () => {
		const { major, minor } = buildTicks({ first: "2026-12-28", last: "2027-01-10", scale: "weeks", pxPerDay: 20 });
		expect(major).toEqual([
			{ key: "2026-12", label: "Dec 2026", left: 0, width: 80 },
			{ key: "2027-01", label: "Jan 2027", left: 80, width: 200 },
		]);
		expect(minor).toEqual([
			{ key: "2026-12-28", label: "28", left: 0, width: 140 },
			{ key: "2027-01-04", label: "4", left: 140, width: 140 },
		]);
	});

	it("months: years over month names across a year end and a leap February", () => {
		const { major, minor } = buildTicks({ first: "2027-12-01", last: "2028-02-29", scale: "months", pxPerDay: 5 });
		expect(major.map((tick) => [tick.label, tick.left, tick.width])).toEqual([
			["2027", 0, 155],
			["2028", 155, 300],
		]);
		expect(minor.map((tick) => [tick.label, tick.width])).toEqual([
			["Dec", 155],
			["Jan", 155],
			["Feb", 145],
		]);
	});

	it("quarters: years over Q1 to Q4", () => {
		const { major, minor } = buildTicks({ first: "2026-10-01", last: "2027-06-30", scale: "quarters", pxPerDay: 2 });
		expect(major.map((tick) => tick.label)).toEqual(["2026", "2027"]);
		expect(minor.map((tick) => tick.label)).toEqual(["Q4", "Q1", "Q2"]);
		expect(minor[1].left).toBe(92 * 2);
	});

	it("covers the whole axis with no gap between ticks", () => {
		const { major, minor } = buildTicks({ first: "2026-01-01", last: "2027-12-31", scale: "months", pxPerDay: 5 });
		for (const row of [major, minor]) {
			expect(row[0].left).toBe(0);
			for (let i = 1; i < row.length; i++) expect(row[i].left).toBe(row[i - 1].left + row[i - 1].width);
			expect(row[row.length - 1].left + row[row.length - 1].width).toBe(730 * 5);
		}
	});
});
