import { describe, expect, it } from "vitest";
import makeRoadmap from "@/observer/page/__fixtures__/makeRoadmap/index.js";
import makeRoadmapView from "@/observer/page/__fixtures__/makeRoadmapView/index.js";
import filterRows from "./index.js";

const slugs = (rows: { epic: { slug: string } }[]) => rows.map((row) => row.epic.slug);

describe("filterRows", () => {
	it("drops Done epics at first, and keeps an epic with nothing scheduled", () => {
		const { rows, noEpic } = filterRows({ result: makeRoadmap(), view: makeRoadmapView() });
		expect(slugs(rows)).toEqual(["auth", "scoring", "someday"]);
		expect(noEpic).toHaveLength(1);
	});

	it("shows Done epics once Done is on, with the read's order and spans untouched", () => {
		const result = makeRoadmap();
		const { rows } = filterRows({ result, view: makeRoadmapView({ epicStatuses: ["backlog", "in-progress", "done"] }) });
		expect(rows).toEqual(result.rows);
	});

	it("goes by the chosen epics, and the No epic row by the empty choice", () => {
		const view = makeRoadmapView({ epics: ["scoring"] });
		const { rows, noEpic } = filterRows({ result: makeRoadmap(), view });
		expect(slugs(rows)).toEqual(["scoring"]);
		expect(noEpic).toEqual([]);
		expect(filterRows({ result: makeRoadmap(), view: makeRoadmapView({ epics: [""] }) })).toMatchObject({ rows: [], noEpic: [{ name: "s4" }] });
	});

	it("ignores the epic statuses for the No epic row", () => {
		const view = makeRoadmapView({ epicStatuses: [] });
		const { rows, noEpic } = filterRows({ result: makeRoadmap(), view });
		expect(rows).toEqual([]);
		expect(noEpic).toHaveLength(1);
	});

	it("drops a sprint whose status is off, and leaves the epic's counts and span as the read gave them", () => {
		const view = makeRoadmapView({ sprintStatuses: ["planned", "active", "unknown"] });
		const { rows } = filterRows({ result: makeRoadmap(), view });
		const auth = rows.find((row) => row.epic.slug === "auth");
		expect(auth?.sprints.map((sprint) => sprint.name)).toEqual(["s4"]);
		expect(auth?.epic).toMatchObject({ done: 4, total: 6 });
		expect(auth?.span).toEqual({ start: "2026-11-09", end: "2026-12-06" });
	});

	it("takes an epic with no sprint row away while a sprint filter is on, and the No epic row too", () => {
		const { rows, noEpic } = filterRows({ result: makeRoadmap(), view: makeRoadmapView({ sprints: ["s3"] }) });
		expect(slugs(rows)).toEqual(["auth"]);
		expect(rows[0].sprints.map((sprint) => sprint.name)).toEqual(["s3"]);
		expect(noEpic).toEqual([]);
	});

	it("drops chosen epics and sprints that left the read, and none left means all", () => {
		const view = makeRoadmapView({ epics: ["gone"], sprints: ["gone"] });
		const { rows, noEpic } = filterRows({ result: makeRoadmap(), view });
		expect(slugs(rows)).toEqual(["auth", "scoring", "someday"]);
		expect(noEpic).toHaveLength(1);
	});
});
