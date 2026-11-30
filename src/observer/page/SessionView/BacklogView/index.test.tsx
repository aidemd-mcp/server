import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BacklogModel, PlanningTaskRow } from "@/observer/page/types/index.js";
import BacklogView from "./index.js";

function row(slug: string, chips: string[] = []): PlanningTaskRow {
	return { slug, title: `Title of ${slug}`, priority: "p2", epic: null, chips, unreadable: null };
}

const MODEL: BacklogModel = {
	groups: [
		{ sprint: "s2", heading: "s2", badge: "Active", dates: "23 Nov – 6 Dec", goal: "Ship it", countLine: "1 task", rows: [row("a")] },
		{ sprint: null, heading: "Unassigned", badge: null, dates: null, goal: null, countLine: "1 task", rows: [row("b", ["Unranked"])] },
	],
	unreadable: ["s9: no frontmatter"],
};

function draw(model: BacklogModel = MODEL): string {
	return renderToStaticMarkup(<BacklogView model={model} focusSprint={null} onOpen={() => undefined} />);
}

describe("BacklogView", () => {
	it("draws a labelled section per group with its badge, dates, goal and count", () => {
		const html = draw();
		expect(html).toContain('<section class="pl-group" aria-label="s2" data-sprint="s2">');
		expect(html).toContain("<h3>s2</h3>");
		expect(html).toContain('<span class="av-badge run">Active</span>');
		expect(html).toContain("23 Nov – 6 Dec");
		expect(html).toContain("Ship it");
		expect(html).toContain('<section class="pl-group" aria-label="Unassigned">');
	});

	it("draws every task as a button and its chip as text", () => {
		const html = draw();
		expect(html.match(/<button type="button" class="av-task pl-row">/g)).toHaveLength(2);
		expect(html).toContain('<span class="av-badge outline">Unranked</span>');
	});

	it("draws an unreadable sprint note as a muted line without a button", () => {
		const html = draw({ groups: [], unreadable: ["s9: no frontmatter"] });
		expect(html).toContain('<p class="pl-muted">s9: no frontmatter</p>');
		expect(html).not.toContain("<button");
	});

	it("leaves the list out of a group with no tasks", () => {
		const html = draw({ groups: [{ sprint: null, heading: "Unassigned", badge: null, dates: null, goal: null, countLine: "0 tasks", rows: [] }], unreadable: [] });
		expect(html).toContain("0 tasks");
		expect(html).not.toContain("<ul");
	});
});
