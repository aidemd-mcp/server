import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BacklogModel, BacklogViewState, PlanningItem } from "@/observer/page/types/index.js";
import BacklogView from "./index.js";

function item(slug: string, state = "Backlog", chips: string[] = []): PlanningItem {
	return { row: { slug, title: `Title of ${slug}`, priority: "p2", epic: null, chips, unreadable: null, sprint: null }, state };
}

const VIEW: BacklogViewState = { epics: [], sort: "created" };

const MODEL: BacklogModel = {
	groups: [
		{ key: "sprint:s2", sprint: "s2", heading: "s2", badge: "Active", dates: "23 Nov – 6 Dec", goal: "Ship it", countLine: "1 task", rows: [item("a", "Todo")] },
		{ key: "other:s0", sprint: "s0", heading: "s0", badge: "Closed", dates: null, goal: null, countLine: "1 task", rows: [item("c", "Done")] },
		{ key: "unassigned", sprint: null, heading: "Unassigned", badge: null, dates: null, goal: null, countLine: "1 task", rows: [item("b", "Backlog", ["Duplicate"])] },
	],
	unreadable: ["s9: no frontmatter"],
	hidden: 0,
	epicOptions: [{ slug: "auth", title: "Authentication" }],
};

function draw({ model = MODEL, view = VIEW, narrow = false }: { model?: BacklogModel; view?: BacklogViewState; narrow?: boolean } = {}): string {
	return renderToStaticMarkup(<BacklogView model={model} view={view} narrow={narrow} focusSprint={null} onChange={() => undefined} onOpen={() => undefined} />);
}

describe("BacklogView", () => {
	it("draws a labelled section per group with its badge, dates, goal and count", () => {
		const html = draw();
		expect(html).toContain('<section class="pl-group" aria-label="s2" data-sprint="s2">');
		expect(html).toContain("<h3>s2</h3>");
		expect(html).toContain('<span class="av-badge run">Active</span>');
		expect(html).toContain('<span class="av-badge neutral">Closed</span>');
		expect(html).toContain("23 Nov – 6 Dec");
		expect(html).toContain("Ship it");
		expect(html).toContain('<section class="pl-group" aria-label="Unassigned">');
	});

	it("draws every task as a button with its folder word first and its chip as text", () => {
		const html = draw();
		expect(html.match(/<button type="button" class="av-task pl-row">/g)).toHaveLength(3);
		expect(html).toMatch(/<span class="av-badge neutral">Todo<\/span>/);
		expect(html).toMatch(/<span class="av-badge neutral">Done<\/span>/);
		expect(html).toContain('<span class="av-badge outline">Duplicate</span>');
	});

	it("draws the controls above the groups", () => {
		const html = draw();
		expect(html.indexOf("Epic")).toBeLessThan(html.indexOf("<section"));
		expect(html).toContain('aria-label="Sort"');
	});

	it("says how many rows the filter hides and keeps the group counts", () => {
		const html = draw({ model: { ...MODEL, hidden: 3 }, view: { epics: ["auth"], sort: "created" } });
		expect(html).toContain("3 rows hidden");
		expect(html).toContain("Show all");
		expect(html).toContain("Epic (1)");
		expect(html).toContain("1 task");
	});

	it("draws an unreadable sprint note as a muted line without a button of its own", () => {
		const html = draw({ model: { ...MODEL, groups: [] } });
		expect(html).toContain('<p class="pl-muted">s9: no frontmatter</p>');
		expect(html).not.toContain("av-task");
	});

	it("leaves the list out of a group with no rows", () => {
		const html = draw({ model: { ...MODEL, groups: [{ key: "unassigned", sprint: null, heading: "Unassigned", badge: null, dates: null, goal: null, countLine: "0 tasks", rows: [] }], unreadable: [] } });
		expect(html).toContain("0 tasks");
		expect(html).not.toContain("<ul");
	});

	it("puts the controls behind the View button on a phone", () => {
		const html = draw({ narrow: true });
		expect(html).toMatch(/>View<span/);
		expect(html).not.toContain('aria-label="Sort"');
	});

	it("has no drag or reorder control", () => {
		expect(draw()).not.toMatch(/draggable|reorder|Move/i);
	});
});
