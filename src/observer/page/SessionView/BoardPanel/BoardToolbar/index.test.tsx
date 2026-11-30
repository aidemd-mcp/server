import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BoardToolbarModel } from "@/observer/page/types/index.js";
import BoardToolbar from "./index.js";

const COUNT = "3 tasks · 1 linked to this session";

function draw({ toolbar, onNext }: { toolbar: BoardToolbarModel; onNext?: (name: string) => void }): string {
	return renderToStaticMarkup(<BoardToolbar toolbar={toolbar} countLine={COUNT} onNext={onNext} />);
}

describe("BoardToolbar", () => {
	it("draws the active sprint's name strong, then its dates and goal as quiet text, above the count line", () => {
		const html = draw({ toolbar: { kind: "sprint", name: "Sprint s-12", dates: "23 Nov – 6 Dec", goal: "Ship the board" } });
		expect(html).toContain(
			'<div class="av-sprint"><strong class="sp-name">Sprint s-12</strong><span class="t2 sp-dates">23 Nov – 6 Dec</span><span class="t2 sp-goal">Ship the board</span></div>',
		);
		expect(html).toContain(`<div class="av-toolbar"><span class="t2">Tasks linked to this session are outlined.</span><span class="count">${COUNT}</span></div>`);
	});

	it("leaves out the dates and the goal a sprint does not have", () => {
		const html = draw({ toolbar: { kind: "sprint", name: "Sprint s-12", dates: null, goal: null } });
		expect(html).not.toContain("sp-dates");
		expect(html).not.toContain("sp-goal");
	});

	it("says there is no active sprint and offers the next one as a button", () => {
		const html = draw({ toolbar: { kind: "none", next: { name: "s-13", label: "Next: s-13, planned from 7 Dec" } }, onNext: () => undefined });
		expect(html).toContain('<strong class="sp-name">No active sprint</strong>');
		expect(html).toContain('<button type="button" class="av-sprint-next">Next: s-13, planned from 7 Dec</button>');
	});

	it("says no sprint is planned when there is no next one", () => {
		const html = draw({ toolbar: { kind: "none", next: null }, onNext: () => undefined });
		expect(html).toContain('<span class="t2">No sprint planned</span>');
		expect(html).not.toContain("<button");
	});

	it("shows the next sprint as text when nothing can open it", () => {
		const html = draw({ toolbar: { kind: "none", next: { name: "s-13", label: "Next: s-13" } } });
		expect(html).toContain('<span class="t2">Next: s-13</span>');
		expect(html).not.toContain("<button");
	});

	it("draws a conflict as a status line", () => {
		const html = draw({ toolbar: { kind: "conflict", text: "a and b are both marked active. A sprint start or close did not finish." } });
		expect(html).toContain('<div class="av-sprint conflict" role="status"><span>a and b are both marked active. A sprint start or close did not finish.</span></div>');
	});

	it("draws the old layout's hint as quiet text", () => {
		const html = draw({ toolbar: { kind: "legacy", hint: "This board still uses the old layout." } });
		expect(html).toContain('<div class="av-sprint"><span class="t2">This board still uses the old layout.</span></div>');
	});

	it("takes the note it is given for the outline explanation", () => {
		const html = renderToStaticMarkup(<BoardToolbar toolbar={{ kind: "none", next: null }} countLine={COUNT} note="Tasks of the open plan are outlined." />);
		expect(html).toContain('<span class="t2">Tasks of the open plan are outlined.</span>');
	});
});
