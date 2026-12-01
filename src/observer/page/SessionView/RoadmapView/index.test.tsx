import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import makeRoadmap from "@/observer/page/__fixtures__/makeRoadmap/index.js";
import makeRoadmapView from "@/observer/page/__fixtures__/makeRoadmapView/index.js";
import RoadmapView from "./index.js";

const SCROLL = { current: { centre: null, top: 0 } };

function draw({ result = makeRoadmap(), view = makeRoadmapView(), narrow = false } = {}): string {
	return renderToStaticMarkup(<RoadmapView result={result} view={view} today="2026-12-01" narrow={narrow} onChange={() => undefined} scroll={SCROLL} onOpen={() => undefined} />);
}

describe("RoadmapView", () => {
	it("draws the controls and the timeline for the spec's roadmap, Done epics held back with the count", () => {
		const html = draw();
		expect(html).toContain('aria-label="Hierarchy"');
		expect(html).toContain('aria-label="Roadmap timeline"');
		expect(html).toContain("Auth");
		expect(html).toContain("Scoring");
		expect(html).not.toContain("Legacy");
		expect(html).toContain("1 row hidden");
	});

	it("says Nothing planned yet in place of the timeline when the read holds nothing", () => {
		const html = draw({ result: makeRoadmap({ rows: [], noEpic: [], sprints: [] }) });
		expect(html).toContain("Nothing planned yet");
		expect(html).not.toContain("Roadmap timeline");
	});

	it("draws the axis alone, with the hidden line, when every row is hidden by the default", () => {
		const result = makeRoadmap({ rows: makeRoadmap().rows.filter((row) => row.epic.derived === "done"), noEpic: [] });
		const html = draw({ result });
		expect(html).toContain("Roadmap timeline");
		expect(html).toContain("rm-head");
		expect(html).toContain("1 row hidden");
		expect(html).not.toContain("rm-row");
	});

	it("puts the controls behind one View button on a phone and keeps the timeline", () => {
		const html = draw({ narrow: true });
		expect(html).toContain("View (1)");
		expect(html).not.toContain('aria-label="Hierarchy"');
		expect(html).toContain("Roadmap timeline");
	});
});
