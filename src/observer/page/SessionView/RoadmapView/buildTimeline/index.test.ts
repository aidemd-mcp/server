import { describe, expect, it } from "vitest";
import makeRoadmap from "@/observer/page/__fixtures__/makeRoadmap/index.js";
import makeRoadmapRow from "@/observer/page/__fixtures__/makeRoadmapRow/index.js";
import makeRoadmapView from "@/observer/page/__fixtures__/makeRoadmapView/index.js";
import buildTimeline from "./index.js";

const TODAY = "2026-12-01";

describe("buildTimeline", () => {
	it("composes the axis, the rows, the hidden count and the menu options", () => {
		const model = buildTimeline({ result: makeRoadmap(), view: makeRoadmapView(), today: TODAY });
		expect(model.axis).toMatchObject({ pxPerDay: 5, first: "2026-10-01", last: "2026-12-31" });
		expect(model.rows.map((row) => row.key)).toEqual(["auth", "scoring", "someday", ""]);
		expect(model.hidden).toBe(1);
		expect(model.nothing).toBe(false);
		expect(model.options.sprints).toEqual(["s3", "s4", "s1"]);
	});

	it("keeps the axis over every dated sprint whatever the filters hide", () => {
		const everything = buildTimeline({ result: makeRoadmap(), view: makeRoadmapView({ epics: ["scoring"] }), today: TODAY });
		expect(everything.rows.map((row) => row.key)).toEqual(["scoring"]);
		expect(everything.axis.labels.map((label) => label.name)).toEqual(["s1", "s3", "s4"]);
	});

	it("is nothing when the read has no row, no No epic sprint and no dated sprint", () => {
		const model = buildTimeline({ result: makeRoadmap({ rows: [], noEpic: [], sprints: [] }), view: makeRoadmapView(), today: TODAY });
		expect(model.nothing).toBe(true);
		expect(model.rows).toEqual([]);
	});

	it("is the axis alone when there are dated sprints and no rows", () => {
		const model = buildTimeline({ result: makeRoadmap({ rows: [], noEpic: [] }), view: makeRoadmapView(), today: TODAY });
		expect(model.nothing).toBe(false);
		expect(model.rows).toEqual([]);
		expect(model.axis.labels).toHaveLength(3);
	});

	it("keeps the axis and the hidden count when every row is hidden by the default", () => {
		const result = makeRoadmap({
			rows: [makeRoadmapRow({ slug: "old", derived: "done" })],
			noEpic: [],
		});
		const model = buildTimeline({ result, view: makeRoadmapView(), today: TODAY });
		expect(model.rows).toEqual([]);
		expect(model.hidden).toBe(1);
		expect(model.nothing).toBe(false);
	});

	it("holds no task: the model has no task, blocker or task slug field", () => {
		const model = buildTimeline({ result: makeRoadmap(), view: makeRoadmapView({ hierarchy: "sprints" }), today: TODAY });
		expect(JSON.stringify(model)).not.toMatch(/task|blocked/i);
	});
});
