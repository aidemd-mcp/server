import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PlanningTaskRow } from "@/observer/page/types/index.js";
import PlanningRow from "./index.js";

const ROW: PlanningTaskRow = { slug: "score-rank", title: "Rank misaligned specs", priority: "p1", epic: "scoring", chips: ["Unranked"], unreadable: null };

function findButton(node: ReactNode): ReactElement<{ onClick(): void }> | null {
	if (!isValidElement(node)) return null;
	const element = node as ReactElement<{ onClick?(): void; children?: ReactNode }>;
	if (element.type === "button") return element as ReactElement<{ onClick(): void }>;
	const children = Array.isArray(element.props.children) ? element.props.children : [element.props.children];
	for (const child of children) {
		const found = findButton(child);
		if (found !== null) return found;
	}
	return null;
}

describe("PlanningRow", () => {
	it("draws the title, slug, priority, epic and chip as text in one button", () => {
		const html = renderToStaticMarkup(<PlanningRow row={ROW} onOpen={() => undefined} />);
		expect(html).toContain('<button type="button" class="av-task pl-row">');
		expect(html).toContain('<span class="t-title">Rank misaligned specs</span>');
		expect(html).toContain('<span class="t-slug">score-rank</span>');
		expect(html).toContain('<span class="av-badge av-prio p1">p1</span>');
		expect(html).toContain('<span class="av-badge neutral">scoring</span>');
		expect(html).toContain('<span class="av-badge outline">Unranked</span>');
	});

	it("opens the task by its slug when the button is clicked", () => {
		const onOpen = vi.fn();
		const button = findButton(PlanningRow({ row: ROW, onOpen }));
		button?.props.onClick();
		expect(onOpen).toHaveBeenCalledWith("score-rank");
	});

	it("shows an Unreadable badge and the reason on the slug for an unreadable note", () => {
		const html = renderToStaticMarkup(
			<PlanningRow row={{ slug: "broken", title: "broken", priority: null, epic: null, chips: [], unreadable: "frontmatter is not YAML" }} onOpen={() => undefined} />,
		);
		expect(html).toContain('<span class="t-slug" title="frontmatter is not YAML">broken</span>');
		expect(html).toContain("Unreadable");
		expect(html).not.toContain("av-prio");
	});

	it("numbers the item by its rank and keeps its children after the button", () => {
		const html = renderToStaticMarkup(
			<PlanningRow row={ROW} rank={4} onOpen={() => undefined}>
				<p>beneath</p>
			</PlanningRow>,
		);
		expect(html.startsWith('<li class="pl-item" value="4">')).toBe(true);
		expect(html.indexOf("</button>")).toBeLessThan(html.indexOf("<p>beneath</p>"));
	});
});
