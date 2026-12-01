import { describe, expect, it } from "vitest";
import type { RoadmapAxisSprint } from "@/types/index.js";
import type { TimelineScale } from "@/observer/page/types/index.js";
import buildAxis from "./index.js";

function sprint(name: string, start: string, end: string): RoadmapAxisSprint {
	return { name, status: "active", start, end };
}

const SPRINTS = [sprint("s1", "2026-12-01", "2026-12-14"), sprint("s2", "2026-12-15", "2027-01-04")];

describe("buildAxis", () => {
	it.each<[TimelineScale, number, string, string]>([
		["weeks", 20, "2026-11-30", "2027-01-10"],
		["months", 5, "2026-12-01", "2027-01-31"],
		["quarters", 2, "2026-10-01", "2027-03-31"],
	])("%s: %ipx a day, widened to whole units, across a year end", (scale, pxPerDay, first, last) => {
		const axis = buildAxis({ sprints: SPRINTS, today: "2026-12-10", scale });
		expect(axis).toMatchObject({ first, last, pxPerDay });
		const days = (Date.parse(last) - Date.parse(first)) / 86_400_000 + 1;
		expect(axis.width).toBe(days * pxPerDay);
	});

	it("puts today's line in the middle of today", () => {
		const axis = buildAxis({ sprints: SPRINTS, today: "2026-12-10", scale: "weeks" });
		expect(axis.todayLeft).toBe(10 * 20 + 10);
	});

	it("starts at today when today is before the first sprint", () => {
		const axis = buildAxis({ sprints: SPRINTS, today: "2026-10-14", scale: "months" });
		expect(axis.first).toBe("2026-10-01");
		expect(axis.todayLeft).toBe(13 * 5 + 2.5);
	});

	it("ends at today when today is after the last sprint", () => {
		const axis = buildAxis({ sprints: SPRINTS, today: "2027-03-02", scale: "months" });
		expect(axis.last).toBe("2027-03-31");
		expect(axis.labels.map((label) => label.name)).toEqual(["s1", "s2"]);
	});

	it.each<[TimelineScale, string, string]>([
		["weeks", "2026-11-30", "2026-12-06"],
		["months", "2026-12-01", "2026-12-31"],
		["quarters", "2026-10-01", "2026-12-31"],
	])("%s: with no dated sprint the axis is today's own unit", (scale, first, last) => {
		const axis = buildAxis({ sprints: [], today: "2026-12-02", scale });
		expect(axis).toMatchObject({ first, last, lanes: 0, labels: [] });
	});

	it("runs through a leap February", () => {
		const axis = buildAxis({ sprints: [sprint("s", "2028-02-20", "2028-03-05")], today: "2028-02-25", scale: "months" });
		expect(axis.minor.map((tick) => [tick.label, tick.width])).toEqual([
			["Feb", 29 * 5],
			["Mar", 31 * 5],
		]);
	});

	it("holds a one-day sprint", () => {
		const axis = buildAxis({ sprints: [sprint("one", "2026-12-03", "2026-12-03")], today: "2026-12-03", scale: "weeks" });
		expect(axis.labels).toEqual([
			{ name: "one", label: "one, Active, 3 Dec to 3 Dec", tip: "one, 3 Dec – 3 Dec", left: 3 * 20, width: 20, lane: 0 },
		]);
	});

	it("lays three overlapping sprints in three lanes", () => {
		const axis = buildAxis({
			sprints: [sprint("a", "2026-12-01", "2026-12-20"), sprint("b", "2026-12-05", "2026-12-25"), sprint("c", "2026-12-10", "2026-12-12")],
			today: "2026-12-10",
			scale: "weeks",
		});
		expect(axis.lanes).toBe(3);
	});

	it("puts only the dated sprints on the axis: an undated sprint is not in the axis list it is given", () => {
		const axis = buildAxis({ sprints: [sprint("dated", "2026-12-01", "2026-12-14")], today: "2026-12-02", scale: "weeks" });
		expect(axis.labels.map((label) => label.name)).toEqual(["dated"]);
	});
});
