import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EpicsModel } from "@/observer/page/types/index.js";
import EpicsView from "./index.js";

const MODEL: EpicsModel = {
	rows: [
		{ kind: "epic", slug: "scoring", title: "Scoring", goal: "Rank leads", status: "Open", target: "Target 2026-12-20", progress: "2/5 done" },
		{ kind: "epic", slug: "old", title: "Old work", goal: null, status: "Unknown status", target: null, progress: "0/0 done" },
		{ kind: "unreadable", slug: "broken", reason: "frontmatter is not YAML" },
	],
	unknownEpic: [{ slug: "orphan", title: "Orphan task", priority: null, epic: "ghost", chips: ["Unknown epic"], unreadable: null }],
};

describe("EpicsView", () => {
	const html = renderToStaticMarkup(<EpicsView model={MODEL} onOpen={() => undefined} />);

	it("draws a labelled section per epic with its status word, target, progress and goal", () => {
		expect(html).toContain('<section class="pl-group" aria-label="Scoring">');
		expect(html).toContain('<span class="av-badge run">Open</span>');
		expect(html).toContain("Target 2026-12-20");
		expect(html).toContain("2/5 done");
		expect(html).toContain("Rank leads");
		expect(html).toContain('<span class="av-badge warn">Unknown status</span>');
	});

	it("draws an unreadable epic as a muted line with its reason", () => {
		expect(html).toContain('<p class="pl-muted">broken: frontmatter is not YAML</p>');
	});

	it("lists the tasks naming an unknown epic as buttons with their chip text", () => {
		expect(html).toContain("<h3>Tasks naming an unknown epic</h3>");
		expect(html).toContain('<span class="t-slug">orphan</span>');
		expect(html).toContain('<span class="av-badge outline">Unknown epic</span>');
	});

	it("leaves the unknown-epic section out when it is empty", () => {
		expect(renderToStaticMarkup(<EpicsView model={{ ...MODEL, unknownEpic: [] }} onOpen={() => undefined} />)).not.toContain("Tasks naming an unknown epic");
	});
});
