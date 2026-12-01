import { useCallback, useEffect, useRef, type RefObject } from "react";

/** True for something that can take focus (an element, or the `document.body` fallback of an unfocused page). */
function canFocus(value: unknown): value is { focus(options?: { preventScroll?: boolean }): void; isConnected: boolean } {
	return typeof value === "object" && value !== null && "focus" in value && typeof value.focus === "function";
}

/**
 * Moves focus to `target` when the drawer mounts and back to what had focus before (the button or
 * row that opened it) when it unmounts, if that is still on the page; the way back never scrolls, so
 * closing details leaves the view that opened them where it was. The drawer is non-modal, so nothing
 * traps focus. It also returns `focusTitleNext`: call it just before opening an item from inside the
 * drawer, and once `itemKey` (the new item) shows, focus moves to `title` without scrolling.
 */
export default function useDrawerFocus({
	target,
	title,
	itemKey,
}: {
	target: RefObject<{ focus(): void } | null>;
	title: RefObject<{ focus(options?: { preventScroll?: boolean }): void } | null>;
	itemKey: string;
}): { focusTitleNext(): void } {
	const titleNext = useRef(false);

	useEffect(() => {
		const opener = document.activeElement;
		target.current?.focus();
		return () => {
			if (canFocus(opener) && opener.isConnected) opener.focus({ preventScroll: true });
		};
	}, [target]);

	useEffect(() => {
		if (!titleNext.current) return;
		titleNext.current = false;
		title.current?.focus({ preventScroll: true });
	}, [itemKey, title]);

	const focusTitleNext = useCallback(() => {
		titleNext.current = true;
	}, []);
	return { focusTitleNext };
}
