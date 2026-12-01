import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EpicsModel, PlanningItem } from "@/observer/page/types/index.js";
import EpicsView from "./index.js";

function item(slug: string, state: string, sprint: string): PlanningItem {
	return { row: { slug, title: `Task ${slug}`, priority: "p1", epic: null, chips: [], unreadable: null, sprint }, state };
}

const MODEL: EpicsModel = {
	rows: [
		{ kind: "epic", slug: "scoring", title: "Scoring", goal: "Rank leads", status: "In Progress", noteChip: null, target: "Target 2026-12-20", progress: "2/5 done", items: [item("rank", "In Progress", "s1"), item("old", "Archived", "No sprint")] },
		{ kind: "epic", slug: "old", title: "Old work", goal: null, status: "Done", noteChip: "Unknown status in note", target: null, progress: "0/0 done", items: [] },
		{ kind: "epic", slug: "later", title: "Later", goal: null, status: "Backlog", noteChip: null, target: null, progress: "0/0 done", items: [] },
		{ kind: "unreadable", slug: "broken", reason: "frontmatter is not YAML", progress: "0/1 done", items: [item("lost", "Todo", "No sprint")] },
	],
	unknownEpic: [{ row: { slug: "orphan", title: "Orphan task", priority: null, epic: "ghost", chips: ["Unknown epic"], unreadable: null, sprint: null }, state: "Backlog" }],
};

describe("EpicsView", () => {
	const html = renderToStaticMarkup(<EpicsView model={MODEL} onOpen={() => undefined} />);

	it("draws a labelled section per epic with its status word, target, progress and goal", () => {
		expect(html).toContain('<section class="pl-group" aria-label="Scoring">');
		expect(html).toContain('<span class="av-badge run">In Progress</span>');
		expect(html).toContain('<span class="av-badge done">Done</span>');
		expect(html).toContain('<span class="av-badge neutral">Backlog</span>');
		expect(html).toContain("Target 2026-12-20");
		expect(html).toContain("2/5 done");
		expect(html).toContain("Rank leads");
	});

	it("draws the chip when the note's status was unknown", () => {
		expect(html).toContain('<span class="av-badge outline">Unknown status in note</span>');
	});

	it("lists an epic's tasks as buttons with folder label and sprint text", () => {
		expect(html).toContain('<span class="t-slug">rank</span>');
		expect(html).toContain('<span class="av-badge neutral">In Progress</span><span class="av-badge av-prio p1">p1</span><span class="av-badge neutral">s1</span>');
		expect(html).toContain('<span class="av-badge neutral">Archived</span>');
		expect(html).toContain('<span class="av-badge neutral">No sprint</span>');
	});

	it("draws an unreadable epic with its reason and its tasks", () => {
		expect(html).toContain('<section class="pl-group" aria-label="broken">');
		expect(html).toContain('<p class="pl-muted">frontmatter is not YAML</p>');
		expect(html).toContain('<span class="t-slug">lost</span>');
	});

	it("lists the tasks naming an unknown epic with their folder label and chip text", () => {
		expect(html).toContain("<h3>Tasks naming an unknown epic</h3>");
		expect(html).toContain('<span class="t-slug">orphan</span>');
		expect(html).toContain('<span class="av-badge outline">Unknown epic</span>');
	});

	it("leaves the unknown-epic section out when it is empty", () => {
		expect(renderToStaticMarkup(<EpicsView model={{ ...MODEL, unknownEpic: [] }} onOpen={() => undefined} />)).not.toContain("Tasks naming an unknown epic");
	});

	it("says No epics yet with no epic, and still lists unknown-epic tasks", () => {
		const none = renderToStaticMarkup(<EpicsView model={{ rows: [], unknownEpic: [] }} onOpen={() => undefined} />);
		expect(none).toContain('<p class="pl-muted">No epics yet</p>');
		const orphans = renderToStaticMarkup(<EpicsView model={{ ...MODEL, rows: [] }} onOpen={() => undefined} />);
		expect(orphans).toContain("No epics yet");
		expect(orphans).toContain("Tasks naming an unknown epic");
		expect(html).not.toContain("No epics yet");
	});
});
