import { describe, expect, it } from "vitest";
import toDayNumber from "@/observer/page/SessionView/RoadmapView/days/toDayNumber/index.js";
import listUnits from "./index.js";

function list(first: string, last: string, unit: "week" | "month" | "quarter" | "year") {
	return listUnits({ first: toDayNumber(first), last: toDayNumber(last), unit }).map((span) => [
		span.key,
		span.end - span.start + 1,
	]);
}

describe("listUnits", () => {
	it("lists weeks by their Monday", () => {
		expect(list("2026-12-28", "2027-01-10", "week")).toEqual([
			["2026-12-28", 7],
			["2027-01-04", 7],
		]);
	});

	it("lists months across a year end and a leap February", () => {
		expect(list("2027-12-01", "2028-02-29", "month")).toEqual([
			["2027-12", 31],
			["2028-01", 31],
			["2028-02", 29],
		]);
	});

	it("lists quarters", () => {
		expect(list("2026-10-01", "2027-03-31", "quarter")).toEqual([
			["2026-Q4", 92],
			["2027-Q1", 90],
		]);
	});

	it("cuts the first and last unit at the axis ends", () => {
		expect(list("2026-11-30", "2027-01-03", "year")).toEqual([
			["2026", 32],
			["2027", 3],
		]);
	});
});
