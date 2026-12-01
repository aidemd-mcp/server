import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import findElements from "@/observer/page/__fixtures__/findElements/index.js";
import makeRoadmap from "@/observer/page/__fixtures__/makeRoadmap/index.js";
import makeRoadmapView from "@/observer/page/__fixtures__/makeRoadmapView/index.js";
import type { TimelineModel, TimelineRow as Row } from "@/observer/page/types/index.js";
import buildTimeline from "@/observer/page/SessionView/RoadmapView/buildTimeline/index.js";
import TimelineRow from "./index.js";

const TODAY = "2026-12-01";
const MODEL: TimelineModel = buildTimeline({
	result: makeRoadmap(),
	view: makeRoadmapView({ hierarchy: "sprints", epicStatuses: ["backlog", "in-progress", "done"] }),
	today: TODAY,
});

function rowOf(key: string, kind: Row["kind"]): Row {
	const row = MODEL.rows.find((candidate) => candidate.key === key && candidate.kind === kind);
	if (row === undefined) throw new Error(`no ${kind} row ${key}`);
	return row;
}

function buttons(tree: ReturnType<typeof TimelineRow>) {
	return findElements({ node: tree, match: (element) => element.type === "button" });
}

function draw({ row, narrow = false }: { row: Row; narrow?: boolean }): string {
	return renderToStaticMarkup(
		<table>
			<tbody>
				<TimelineRow row={row} axis={MODEL.axis} narrow={narrow} onToggle={() => undefined} onOpen={() => undefined} />
			</tbody>
		</table>,
	);
}

describe("TimelineRow", () => {
	it("opens a sprint under an epic from its title button and from its bar, with the epic's slug", () => {
		const onOpen = vi.fn();
		const onToggle = vi.fn();
		const row = rowOf("auth/s4", "sprint");
		const [title, bar] = buttons(TimelineRow({ row, axis: MODEL.axis, narrow: false, onToggle, onOpen }));
		expect(title?.props["aria-label"]).toBe("s4, Active, 23 Nov to 6 Dec, 1 of 3 done");
		(title?.props.onClick as () => void)();
		(bar?.props.onClick as () => void)();
		expect(onOpen).toHaveBeenCalledTimes(2);
		expect(onOpen).toHaveBeenNthCalledWith(1, { kind: "sprint", name: "s4", epic: "auth" });
		expect(onOpen).toHaveBeenNthCalledWith(2, { kind: "sprint", name: "s4", epic: "auth" });
		expect(onToggle).not.toHaveBeenCalled();
	});

	it("opens a sprint under No epic with a null epic", () => {
		const onOpen = vi.fn();
		const row = rowOf("/s4", "sprint");
		(buttons(TimelineRow({ row, axis: MODEL.axis, narrow: false, onToggle: () => undefined, onOpen }))[0]?.props.onClick as () => void)();
		expect(onOpen).toHaveBeenCalledWith({ kind: "sprint", name: "s4", epic: null });
	});

	it("makes the bar a pointer-only button, hidden from assistive technology and out of the tab order", () => {
		const html = draw({ row: rowOf("auth/s4", "sprint") });
		expect(html).toMatch(/<button type="button" tabindex="-1" aria-hidden="true" class="rm-bar sprint active"/);
	});

	it("toggles an epic from its button, opens no sprint, and draws its bar as no control", () => {
		const onOpen = vi.fn();
		const onToggle = vi.fn();
		const row = rowOf("auth", "epic");
		const found = buttons(TimelineRow({ row, axis: MODEL.axis, narrow: false, onToggle, onOpen }));
		expect(found).toHaveLength(1);
		expect(found[0]?.props["aria-expanded"]).toBe(true);
		(found[0]?.props.onClick as () => void)();
		expect(onToggle).toHaveBeenCalledWith("auth");
		expect(onOpen).not.toHaveBeenCalled();
		expect(draw({ row })).toMatch(/<span class="rm-bar epic progress"/);
	});

	it("draws no toggle for an epic without sprints, and its words span Start and End", () => {
		const row = rowOf("someday", "epic");
		expect(buttons(TimelineRow({ row, axis: MODEL.axis, narrow: false, onToggle: () => undefined, onOpen: () => undefined }))).toHaveLength(0);
		const html = draw({ row });
		expect(html).toContain('colSpan="2">Not scheduled<');
		expect(html).not.toContain("aria-expanded");
	});

	it("draws the No epic row with a toggle and no dates, status or bar", () => {
		const html = draw({ row: rowOf("", "epic") });
		expect(html).toContain("No epic");
		expect(html).toContain("aria-expanded");
		expect(html).not.toContain("rm-bar");
	});

	it("draws an unreadable note's reason beside the button, not inside it", () => {
		const row: Row = { ...(rowOf("someday", "epic") as Extract<Row, { kind: "epic" }>), canOpen: true, reason: "Frontmatter is not valid YAML" };
		const [button] = buttons(TimelineRow({ row, axis: MODEL.axis, narrow: false, onToggle: () => undefined, onOpen: () => undefined }));
		expect(JSON.stringify(button)).not.toContain("not valid YAML");
		expect(draw({ row })).toContain("Frontmatter is not valid YAML");
	});

	it("puts status and dates on a second line of the title cell on a phone, with no Start, End or Status cell", () => {
		const html = draw({ row: rowOf("auth/s4", "sprint"), narrow: true });
		expect(html).toContain("Active · 23 Nov – 6 Dec");
		expect(html).not.toContain("rm-c2");
		expect(html).not.toContain("rm-c4");
	});

	it("carries the words that replace the dates on the second line on a phone", () => {
		const row: Row = { ...rowOf("auth/s4", "sprint"), start: null, end: null, undated: "Not scheduled", bar: null };
		const html = draw({ row, narrow: true });
		expect(html).toContain("Active · Not scheduled");
		expect(html).not.toContain("rm-undated");
	});

	it("words the status beside the bar's colour", () => {
		expect(draw({ row: rowOf("auth/s3", "sprint") })).toContain(">Closed<");
		expect(draw({ row: rowOf("scoring", "epic") })).toContain(">Backlog<");
	});
});
