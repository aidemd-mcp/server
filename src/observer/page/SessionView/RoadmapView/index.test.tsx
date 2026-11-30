import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PlanningTaskRow, RoadmapModel } from "@/observer/page/types/index.js";
import RoadmapView from "./index.js";

function row(slug: string, chips: string[] = []): PlanningTaskRow {
	return { slug, title: `Title of ${slug}`, priority: "p1", epic: "scoring", chips, unreadable: null };
}

const MODEL: RoadmapModel = {
	sections: [
		{
			slug: "scoring",
			heading: "Scoring",
			progress: "1/3",
			target: "Target 2026-12-20",
			badge: null,
			entries: [
				{ kind: "task", rank: 1, task: row("a", ["Above its blocker b"]), state: "In Progress", target: "Target 2026-12-10", relations: [{ label: "Blocked by", slugs: ["b"] }] },
				{ kind: "missing", rank: 2, slug: "gone", text: "gone — missing" },
			],
			unranked: [row("c", ["Unranked"])],
		},
		{ slug: "plan", heading: "plan (no epic note)", progress: null, target: null, badge: "Not ranked", entries: [], unranked: [] },
	],
	unplanned: [{ kind: "task", rank: 1, task: row("d"), state: "Backlog", target: null, relations: [] }],
	unrankedUnplanned: [row("e")],
};

describe("RoadmapView", () => {
	const html = renderToStaticMarkup(<RoadmapView model={MODEL} onOpen={() => undefined} />);

	it("draws a labelled section per epic with progress, target and a Not ranked badge", () => {
		expect(html).toContain('<section class="pl-group" aria-label="Scoring">');
		expect(html).toContain("1/3");
		expect(html).toContain("Target 2026-12-20");
		expect(html).toContain('<h3>plan (no epic note)</h3><span class="av-badge outline">Not ranked</span>');
	});

	it("numbers ranked entries in an ordered list by rank", () => {
		expect(html).toContain('<ol class="pl-list"><li class="pl-item" value="1">');
		expect(html).toContain('<li class="pl-item pl-muted" value="2">gone — missing</li>');
	});

	it("draws a task's state, target, relation slug button and chip as text", () => {
		expect(html).toContain('<span class="av-badge neutral">In Progress</span>');
		expect(html).toContain("Target 2026-12-10");
		expect(html).toContain('Blocked by<button type="button" class="av-linkbtn">b</button>');
		expect(html).toContain('<span class="av-badge outline">Above its blocker b</span>');
	});

	it("gives a missing row no button", () => {
		expect(html).not.toMatch(/<li class="pl-item pl-muted"[^>]*>[^<]*<button/);
	});

	it("draws the unranked rows under an Unranked heading and then the Unplanned section", () => {
		expect(html).toContain('<h4 class="pl-sub">Unranked</h4>');
		expect(html).toContain('<section class="pl-group" aria-label="Unplanned">');
		expect(html).toContain('<span class="t-slug">e</span>');
	});

	it("leaves the Unplanned section out when nothing is unplanned", () => {
		expect(renderToStaticMarkup(<RoadmapView model={{ ...MODEL, unplanned: [], unrankedUnplanned: [] }} onOpen={() => undefined} />)).not.toContain("Unplanned");
	});
});
