import { useCallback, useLayoutEffect, useRef, type MutableRefObject } from "react";
import type { AxisScroll, TimelineAxis } from "@/observer/page/types/index.js";
import findCentre from "./findCentre/index.js";
import pickLeft from "./pickLeft/index.js";

/** What identifies an axis: another scale, or a re-read that moves its ends, is a new axis. */
function keyOf(axis: TimelineAxis): string {
	return `${axis.first}|${axis.last}|${axis.pxPerDay}`;
}

/** The width of the axis part the box shows: its width less the fixed columns, which end where the axis cell starts. */
function measureView(box: HTMLElement): number {
	const cell = box.querySelector<HTMLElement>("[data-axis-cell]");
	return Math.max(0, box.clientWidth - (cell?.offsetLeft ?? 0));
}

/**
 * Keeps the timeline's scroll box where the viewer left it. It returns the box's ref callback. On the
 * first draw it restores the held centre day and top, or else puts today in the middle; when the axis
 * is a new one (another scale, a re-read) it keeps the held centre day in the middle, unless today was in
 * view and that would push it out (see `pickLeft`). Every scroll
 * writes the centre day and top to `scroll`, a ref: never to state, so scrolling renders nothing.
 * Scrolling is never smooth.
 */
export default function useAxisScroll({
	axis,
	scroll,
}: {
	axis: TimelineAxis;
	scroll: MutableRefObject<AxisScroll>;
}): (box: HTMLDivElement | null) => void | (() => void) {
	const box = useRef<HTMLDivElement | null>(null);
	const current = useRef(axis);
	const placed = useRef<string | null>(null);

	const attach = useCallback(
		(element: HTMLDivElement | null) => {
			if (element === null) return undefined;
			box.current = element;
			const onScroll = () => {
				scroll.current = {
					centre: findCentre({ left: element.scrollLeft, viewWidth: measureView(element), axis: current.current }),
					top: element.scrollTop,
				};
			};
			element.addEventListener("scroll", onScroll);
			return () => {
				element.removeEventListener("scroll", onScroll);
				box.current = null;
			};
		},
		[scroll],
	);

	useLayoutEffect(() => {
		const previous = current.current;
		current.current = axis;
		const element = box.current;
		const key = keyOf(axis);
		if (element === null || placed.current === key) return;
		const viewWidth = measureView(element);
		const first = placed.current === null;
		element.scrollLeft = pickLeft({ axis, previous, centre: scroll.current.centre, viewWidth });
		if (first) element.scrollTop = scroll.current.top;
		placed.current = key;
	}, [axis, scroll]);

	return attach;
}
