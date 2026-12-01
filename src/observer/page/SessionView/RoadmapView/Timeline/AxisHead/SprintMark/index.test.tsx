import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import findElements from "@/observer/page/__fixtures__/findElements/index.js";
import type { TimelineLabel } from "@/observer/page/types/index.js";
import SprintMark from "./index.js";

const LABEL: TimelineLabel = { name: "s4", label: "s4, Active, 23 Nov to 6 Dec", tip: "s4, 23 Nov – 6 Dec", left: 120, width: 70, lane: 0 };

describe("SprintMark", () => {
	it("is one button with the accessible name, no title and no tabindex of its own", () => {
		const tree = SprintMark({ label: LABEL, top: 48, height: 24, first: true, onOpen: () => undefined });
		const buttons = findElements({ node: tree, match: (element) => element.type === "button" });
		expect(buttons).toHaveLength(1);
		expect(buttons[0].props["aria-label"]).toBe(LABEL.label);
		expect(buttons[0].props.type).toBe("button");
		expect(buttons[0].props.title).toBeUndefined();
		expect(buttons[0].props.tabIndex).toBeUndefined();
	});

	it("sends exactly the sprint's name when clicked, with no epic key", () => {
		const onOpen = vi.fn();
		const tree = SprintMark({ label: LABEL, top: 48, height: 24, first: true, onOpen });
		const [button] = findElements({ node: tree, match: (element) => element.type === "button" });
		(button.props.onClick as () => void)();
		expect(onOpen).toHaveBeenCalledTimes(1);
		expect(onOpen.mock.calls[0][0]).toStrictEqual({ kind: "sprint", name: "s4" });
		expect("epic" in onOpen.mock.calls[0][0]).toBe(false);
	});

	it("puts the name in a fit box and places the mark in its lane", () => {
		const html = renderToStaticMarkup(<SprintMark label={LABEL} top={72} height={24} first={false} onOpen={() => undefined} />);
		expect(html).toContain('<span class="rm-fit"><span class="rm-labelname">s4</span></span>');
		expect(html).toContain('style="left:120px;width:70px;top:72px;height:24px"');
		expect(html).toContain('class="rm-label"');
		expect(html).not.toContain("rm-label top");
	});

	it("marks the first lane with `top`", () => {
		const html = renderToStaticMarkup(<SprintMark label={LABEL} top={48} height={24} first={true} onOpen={() => undefined} />);
		expect(html).toContain('class="rm-label top"');
	});

	it("draws the tip beside the button, with its spacer as wide as the mark's left, and hides it from assistive technology", () => {
		const html = renderToStaticMarkup(<SprintMark label={LABEL} top={48} height={24} first={true} onOpen={() => undefined} />);
		expect(html).toContain('</button><span class="rm-tip" aria-hidden="true"><span style="flex-basis:120px"></span><span class="rm-tiptext">s4, 23 Nov – 6 Dec</span></span>');
	});
});
