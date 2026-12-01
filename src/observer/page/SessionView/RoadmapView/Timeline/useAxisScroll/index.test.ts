import { Text } from "ink";
import { render } from "ink-testing-library";
import { createElement, type MutableRefObject } from "react";
import { describe, expect, it } from "vitest";
import buildAxis from "@/observer/page/SessionView/RoadmapView/buildTimeline/buildAxis/index.js";
import type { AxisScroll, TimelineAxis, TimelineScale } from "@/observer/page/types/index.js";
import useAxisScroll from "./index.js";
import findCentre from "./findCentre/index.js";

const SPRINTS = [{ name: "s4", status: "active" as const, start: "2026-09-01", end: "2027-01-31" }];
const axisAt = (scale: TimelineScale): TimelineAxis => buildAxis({ sprints: SPRINTS, today: "2026-12-01", scale });

/** What the viewer sees of the axis in the fake box: 500px less 100px of fixed columns. */
const VIEW_WIDTH = 400;

type FakeBox = {
	clientWidth: number;
	scrollLeft: number;
	scrollTop: number;
	listeners: Map<string, () => void>;
	addEventListener(type: string, listener: () => void): void;
	removeEventListener(type: string): void;
	querySelector(): { offsetLeft: number };
};

function makeBox(): FakeBox {
	const listeners = new Map<string, () => void>();
	return {
		clientWidth: 500,
		scrollLeft: 0,
		scrollTop: 0,
		listeners,
		addEventListener: (type, listener) => void listeners.set(type, listener),
		removeEventListener: (type) => void listeners.delete(type),
		querySelector: () => ({ offsetLeft: 100 }),
	};
}

/**
 * Mounts the hook and hands the fake box to its ref callback while rendering, which is before the
 * layout effect runs, as React does with a real element.
 */
function mount({ axis, scroll, box }: { axis: TimelineAxis; scroll: MutableRefObject<AxisScroll>; box: FakeBox }) {
	const held: { detach: void | (() => void) } = { detach: undefined };
	function Probe({ axis: current }: { axis: TimelineAxis }) {
		const attach = useAxisScroll({ axis: current, scroll });
		held.detach = attach(box as unknown as HTMLDivElement);
		return createElement(Text, null, "x");
	}
	const view = render(createElement(Probe, { axis }));
	return { rerender: (next: TimelineAxis) => view.rerender(createElement(Probe, { axis: next })), held };
}

describe("useAxisScroll", () => {
	it("centres today on the first draw when nothing is held", () => {
		const box = makeBox();
		const axis = axisAt("weeks");
		mount({ axis, scroll: { current: { centre: null, top: 0 } }, box });
		expect(findCentre({ left: box.scrollLeft, viewWidth: VIEW_WIDTH, axis })).toBe("2026-12-01");
	});

	it("restores the held centre and top on the first draw", () => {
		const box = makeBox();
		const axis = axisAt("weeks");
		mount({ axis, scroll: { current: { centre: "2026-11-25", top: 77 } }, box });
		expect(findCentre({ left: box.scrollLeft, viewWidth: VIEW_WIDTH, axis })).toBe("2026-11-25");
		expect(box.scrollTop).toBe(77);
	});

	it("keeps the held centre day in the middle on a new axis", () => {
		const box = makeBox();
		const scroll = { current: { centre: "2026-11-25", top: 0 } };
		const harness = mount({ axis: axisAt("weeks"), scroll, box });
		const quarters = axisAt("quarters");
		harness.rerender(quarters);
		expect(findCentre({ left: box.scrollLeft, viewWidth: VIEW_WIDTH, axis: quarters })).toBe("2026-11-25");
	});

	it("keeps today in view when another scale would push it out of the shown part", () => {
		const box = makeBox();
		// Held at Months with today 37 days to the right of the centre: 185 px, shown there, 740 px away at Weeks.
		const scroll = { current: { centre: "2026-10-25", top: 0 } };
		const harness = mount({ axis: axisAt("months"), scroll, box });
		const weeks = axisAt("weeks");
		harness.rerender(weeks);
		expect(box.scrollLeft).toBeLessThanOrEqual(weeks.todayLeft);
		expect(box.scrollLeft + VIEW_WIDTH).toBeGreaterThanOrEqual(weeks.todayLeft);
	});

	it("writes the centre day and top to the ref on scroll, and stops listening once detached", () => {
		const box = makeBox();
		const axis = axisAt("weeks");
		const scroll = { current: { centre: null as string | null, top: 0 } };
		const harness = mount({ axis, scroll, box });
		box.scrollLeft = 200;
		box.scrollTop = 33;
		box.listeners.get("scroll")?.();
		expect(scroll.current).toEqual({ centre: findCentre({ left: 200, viewWidth: VIEW_WIDTH, axis }), top: 33 });
		(harness.held.detach as () => void)();
		expect(box.listeners.size).toBe(0);
	});
});
