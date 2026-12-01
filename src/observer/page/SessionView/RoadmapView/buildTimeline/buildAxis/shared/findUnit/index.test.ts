import { describe, expect, it } from "vitest";
import type { TimelineUnit } from "@/observer/page/types/index.js";
import toDayNumber from "@/observer/page/SessionView/RoadmapView/days/toDayNumber/index.js";
import toDayText from "@/observer/page/SessionView/RoadmapView/days/toDayText/index.js";
import findUnit from "./index.js";

function unitOf(day: string, unit: TimelineUnit): [string, string] {
	const { start, end } = findUnit({ day: toDayNumber(day), unit });
	return [toDayText(start), toDayText(end)];
}

describe("findUnit", () => {
	it.each([
		["2026-12-02", "2026-11-30", "2026-12-06"],
		["2026-11-30", "2026-11-30", "2026-12-06"],
		["2026-12-06", "2026-11-30", "2026-12-06"],
		["2026-12-07", "2026-12-07", "2026-12-13"],
		["1970-01-01", "1969-12-29", "1970-01-04"],
	])("puts %s in the week %s to %s", (day, start, end) => {
		expect(unitOf(day, "week")).toEqual([start, end]);
	});

	it.each([
		["2026-12-15", "2026-12-01", "2026-12-31"],
		["2028-02-10", "2028-02-01", "2028-02-29"],
		["2027-02-10", "2027-02-01", "2027-02-28"],
	])("puts %s in the month %s to %s", (day, start, end) => {
		expect(unitOf(day, "month")).toEqual([start, end]);
	});

	it.each([
		["2026-01-01", "2026-01-01", "2026-03-31"],
		["2026-05-20", "2026-04-01", "2026-06-30"],
		["2026-12-31", "2026-10-01", "2026-12-31"],
	])("puts %s in the quarter %s to %s", (day, start, end) => {
		expect(unitOf(day, "quarter")).toEqual([start, end]);
	});

	it("puts a day in its year", () => {
		expect(unitOf("2026-06-15", "year")).toEqual(["2026-01-01", "2026-12-31"]);
	});
});
