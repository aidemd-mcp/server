import { describe, expect, it } from "vitest";
import type { RoadmapAxisSprint } from "@/types/index.js";
import layLabels from "./index.js";

function sprint(name: string, start: string, end: string): RoadmapAxisSprint {
	return { name, status: "planned", start, end };
}

const TODAY = "2026-12-01";

describe("layLabels", () => {
	it("words the label and the tip with the full name and dates and counts the end day in the width", () => {
		const { labels, lanes } = layLabels({ sprints: [sprint("s1", "2026-12-01", "2026-12-14")], first: "2026-11-30", pxPerDay: 5, today: TODAY });
		expect(labels).toEqual([{ name: "s1", label: "s1, Planned, 1 Dec to 14 Dec", tip: "s1, 1 Dec – 14 Dec", left: 5, width: 70, lane: 0 }]);
		expect(lanes).toBe(1);
	});

	it("gives a one-day sprint one day of width", () => {
		const { labels } = layLabels({ sprints: [sprint("s1", "2026-12-01", "2026-12-01")], first: "2026-12-01", pxPerDay: 20, today: TODAY });
		expect(labels[0].width).toBe(20);
	});

	it("shares a lane between sprints that follow each other", () => {
		const { labels, lanes } = layLabels({
			sprints: [sprint("a", "2026-12-01", "2026-12-07"), sprint("b", "2026-12-08", "2026-12-14")],
			first: "2026-12-01",
			pxPerDay: 5,
			today: TODAY,
		});
		expect(labels.map((label) => label.lane)).toEqual([0, 0]);
		expect(lanes).toBe(1);
	});

	it("puts three overlapping sprints in three lanes", () => {
		const { labels, lanes } = layLabels({
			sprints: [sprint("a", "2026-12-01", "2026-12-20"), sprint("b", "2026-12-05", "2026-12-25"), sprint("c", "2026-12-10", "2026-12-12")],
			first: "2026-12-01",
			pxPerDay: 5,
			today: TODAY,
		});
		expect(labels.map((label) => label.lane)).toEqual([0, 1, 2]);
		expect(lanes).toBe(3);
	});

	it("reuses a freed lane for a later sprint", () => {
		const { labels } = layLabels({
			sprints: [sprint("a", "2026-12-01", "2026-12-10"), sprint("b", "2026-12-05", "2026-12-20"), sprint("c", "2026-12-11", "2026-12-15")],
			first: "2026-12-01",
			pxPerDay: 5,
			today: TODAY,
		});
		expect(labels.map((label) => label.lane)).toEqual([0, 1, 0]);
	});

	it("needs no lane when no sprint is dated", () => {
		expect(layLabels({ sprints: [], first: "2026-12-01", pxPerDay: 5, today: TODAY })).toEqual({ labels: [], lanes: 0 });
	});

	it.each([
		["planned", "Planned"],
		["active", "Active"],
		["closed", "Closed"],
		["unknown", "Unknown status"],
	] as const)("names a %s sprint with the word %s", (status, word) => {
		const { labels } = layLabels({ sprints: [{ name: "s1", status, start: "2026-12-01", end: "2026-12-14" }], first: "2026-12-01", pxPerDay: 5, today: TODAY });
		expect(labels[0].label).toBe(`s1, ${word}, 1 Dec to 14 Dec`);
	});

	it("writes the year of a date outside today's year, in the label and the tip", () => {
		const { labels } = layLabels({ sprints: [sprint("s2", "2026-12-28", "2027-01-10")], first: "2026-12-28", pxPerDay: 5, today: TODAY });
		expect(labels[0].label).toBe("s2, Planned, 28 Dec to 10 Jan 2027");
		expect(labels[0].tip).toBe("s2, 28 Dec – 10 Jan 2027");
	});

	it("shares a lane between two back-to-back one-day sprints with long names, and gives overlapping ones two", () => {
		const long = "a-very-long-sprint-name-that-could-never-fit-in-one-day";
		const back = layLabels({ sprints: [sprint(long + "-1", "2026-12-01", "2026-12-01"), sprint(long + "-2", "2026-12-02", "2026-12-02")], first: "2026-12-01", pxPerDay: 5, today: TODAY });
		expect(back.labels.map((label) => label.lane)).toEqual([0, 0]);
		expect(back.lanes).toBe(1);
		const over = layLabels({ sprints: [sprint(long + "-1", "2026-12-01", "2026-12-02"), sprint(long + "-2", "2026-12-02", "2026-12-03")], first: "2026-12-01", pxPerDay: 5, today: TODAY });
		expect(over.labels.map((label) => label.lane)).toEqual([0, 1]);
		expect(over.lanes).toBe(2);
	});
});
