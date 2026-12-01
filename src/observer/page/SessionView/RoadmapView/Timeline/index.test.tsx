import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import findElements from "@/observer/page/__fixtures__/findElements/index.js";
import makeRoadmap from "@/observer/page/__fixtures__/makeRoadmap/index.js";
import makeRoadmapView from "@/observer/page/__fixtures__/makeRoadmapView/index.js";
import type { RoadmapViewState, TimelineLabel } from "@/observer/page/types/index.js";
import buildTimeline from "@/observer/page/SessionView/RoadmapView/buildTimeline/index.js";
import Timeline from "./index.js";
import AxisHead from "./AxisHead/index.js";
import SprintMark from "./AxisHead/SprintMark/index.js";

const TODAY = "2026-12-01";
const SCROLL = { current: { centre: null, top: 0 } };

function draw({ view = makeRoadmapView(), narrow = false }: { view?: RoadmapViewState; narrow?: boolean } = {}): string {
	const model = buildTimeline({ result: makeRoadmap(), view, today: TODAY });
	return renderToStaticMarkup(<Timeline model={model} narrow={narrow} scroll={SCROLL} onToggle={() => undefined} onOpen={() => undefined} />);
}

const OPEN = makeRoadmapView({ hierarchy: "sprints", epicStatuses: ["backlog", "in-progress", "done"] });

describe("Timeline", () => {
	it("is one table in one focusable, named scroll region", () => {
		const html = draw();
		expect(html).toMatch(/^<div class="rm-scroll" role="region" aria-label="Roadmap timeline" tabindex="0"><table/);
		expect(html.match(/<table/g)).toHaveLength(1);
		expect(html.match(/<\/table>/g)).toHaveLength(1);
	});

	it("heads Title, Start, End, Status and the axis, the first four sticky and the header on top", () => {
		const html = draw();
		for (const [word, column] of [["Title", "rm-c1"], ["Start", "rm-c2"], ["End", "rm-c3"], ["Status", "rm-c4"]] as const) {
			expect(html).toContain(`<th scope="col" class="${column}">${word}</th>`);
		}
		expect(html).toMatch(/<th scope="col" class="rm-axis" data-axis-cell="true"><div class="rm-head"/);
		expect(html).toContain("<thead>");
	});

	it("draws each row title as a row header, with the epic's toggle collapsed at first", () => {
		const html = draw();
		expect(html).toMatch(/<th scope="row" class="rm-c1">/);
		expect(html).toMatch(/aria-expanded="false"/);
		expect(html).not.toContain("aria-expanded=\"true\"");
		expect(html).toContain(">Auth<");
		expect(html).not.toContain("rm-row sprint");
	});

	it("draws sprint rows named by their full label when the hierarchy opens them", () => {
		const html = draw({ view: OPEN });
		expect(html).toContain('aria-label="s3, Closed, 9 Nov to 22 Nov, 3 of 3 done"');
		expect(html).toContain('aria-label="s4, Active, 23 Nov to 6 Dec, 1 of 3 done"');
		expect(html).toContain('aria-expanded="true"');
	});

	it("words every status beside its colour", () => {
		const html = draw({ view: OPEN });
		for (const word of ["In Progress", "Backlog", "Done", "Closed", "Active"]) expect(html).toContain(`>${word}<`);
	});

	it("draws the axis header: major and minor ticks, a button for each sprint mark, and today's line", () => {
		const html = draw();
		expect(html).toContain('class="rm-tick major"');
		expect(html).toContain('class="rm-tick minor"');
		expect(html).toMatch(/<button type="button" class="rm-label[^"]*" aria-label="s4, Active, 23 Nov to 6 Dec"/);
		expect(html).toContain('<span class="rm-tiptext">s4, 23 Nov – 6 Dec</span>');
		expect(html).toContain('class="rm-today"');
	});

	it.each(["weeks", "months", "quarters"] as const)("draws a button per dated sprint at %s, one with no visible row included, none with title or tabindex", (scale) => {
		const html = draw({ view: makeRoadmapView({ scale }) });
		const head = html.slice(html.indexOf('<div class="rm-head"'), html.indexOf("</thead>"));
		expect(head.match(/<button/g)).toHaveLength(3);
		for (const name of ["s1", "s3", "s4"]) expect(head).toContain(`<span class="rm-labelname">${name}</span>`);
		expect(html).not.toContain("rm-row sprint");
		expect(head).not.toMatch(/<button[^>]*\b(title|tabindex)=/);
	});

	it("opens a sprint from its mark with no epic, keyed by name", () => {
		const onOpen = vi.fn();
		const model = buildTimeline({ result: makeRoadmap(), view: makeRoadmapView(), today: TODAY });
		const tree = AxisHead({ axis: model.axis, onOpen });
		const marks = findElements({ node: tree, match: (element) => element.type === SprintMark });
		expect(marks.map((mark) => (mark.props as unknown as { label: TimelineLabel }).label.name)).toEqual(["s1", "s3", "s4"]);
		expect(marks.map((mark) => mark.key)).toEqual(["s1", "s3", "s4"]);
		const drawn = SprintMark(marks[2].props as unknown as Parameters<typeof SprintMark>[0]);
		const [button] = findElements({ node: drawn, match: (element) => element.type === "button" });
		(button.props.onClick as () => void)();
		expect(onOpen).toHaveBeenCalledWith({ kind: "sprint", name: "s4" });
	});

	it("makes the head 48 tall plus 24 for each lane, whatever the names", () => {
		const long = "a-sprint-name-much-too-long-for-its-mark";
		const crowded = makeRoadmap({
			sprints: [
				{ name: `${long}-1`, status: "active", start: "2026-12-01", end: "2026-12-01" },
				{ name: `${long}-2`, status: "active", start: "2026-12-02", end: "2026-12-02" },
				{ name: `${long}-3`, status: "active", start: "2026-12-02", end: "2026-12-05" },
			],
		});
		const model = buildTimeline({ result: crowded, view: makeRoadmapView(), today: TODAY });
		expect(model.axis.lanes).toBe(2);
		const render = (built: typeof model) => renderToStaticMarkup(<Timeline model={built} narrow={false} scroll={SCROLL} onToggle={() => undefined} onOpen={() => undefined} />);
		expect(render(model)).toMatch(/<div class="rm-head" style="width:\d+px;height:96px">/);
		const short = buildTimeline({ result: makeRoadmap({ sprints: [{ name: "x", status: "active", start: "2026-12-01", end: "2026-12-01" }] }), view: makeRoadmapView(), today: TODAY });
		expect(render(short)).toMatch(/<div class="rm-head" style="width:\d+px;height:72px">/);
	});

	it("draws the same buttons on a phone", () => {
		const html = draw({ narrow: true });
		const head = html.slice(html.indexOf('<div class="rm-head"'), html.indexOf("</thead>"));
		expect(head.match(/<button/g)).toHaveLength(3);
	});

	it("draws epic bars with no control and sprint bars as hidden buttons", () => {
		const html = draw({ view: OPEN });
		expect(html).toContain('<span class="rm-bar epic progress"');
		expect(html).toContain('class="rm-bar sprint active"');
		expect(html).toMatch(/<button type="button" tabindex="-1" aria-hidden="true" class="rm-bar sprint closed"/);
	});

	it("has no range input, no drag handle and no task", () => {
		const html = draw({ view: OPEN });
		expect(html).not.toContain('type="range"');
		expect(html).not.toContain("draggable");
		expect(html).not.toContain("fix-it");
	});

	it("draws the axis alone when every row is hidden", () => {
		const model = buildTimeline({ result: makeRoadmap({ noEpic: [] }), view: makeRoadmapView({ epicStatuses: [] }), today: TODAY });
		const html = renderToStaticMarkup(<Timeline model={model} narrow={false} scroll={SCROLL} onToggle={() => undefined} onOpen={() => undefined} />);
		expect(html).toContain("rm-head");
		expect(html).not.toContain("rm-row");
	});

	it("draws one fixed column on a phone, with the dates and status under each title", () => {
		const html = draw({ narrow: true, view: OPEN });
		expect(html).not.toContain("rm-c2");
		expect(html).not.toContain(">Start<");
		expect(html).toContain("Active · 23 Nov – 6 Dec");
		expect(html.match(/<col /g)).toHaveLength(2);
	});
});
