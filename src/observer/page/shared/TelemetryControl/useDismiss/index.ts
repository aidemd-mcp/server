import { useEffect, type RefObject } from "react";

/**
 * Closes an open overlay on Escape or a mouse press outside `rootRef`, then hands focus back to
 * `returnFocusRef` (the button that opened it). Listens on `document` only while `open`, and
 * removes both listeners when it closes or the component unmounts.
 */
export default function useDismiss({
	open,
	rootRef,
	returnFocusRef,
	onDismiss,
}: {
	open: boolean;
	rootRef: RefObject<HTMLElement | null>;
	returnFocusRef: RefObject<HTMLElement | null>;
	onDismiss(): void;
}): void {
	useEffect(() => {
		if (!open) return;
		const dismiss = (): void => {
			onDismiss();
			returnFocusRef.current?.focus();
		};
		const away = (event: MouseEvent): void => {
			if (rootRef.current !== null && !rootRef.current.contains(event.target as Node)) dismiss();
		};
		const escape = (event: KeyboardEvent): void => {
			if (event.key === "Escape") dismiss();
		};
		document.addEventListener("mousedown", away);
		document.addEventListener("keydown", escape);
		return () => {
			document.removeEventListener("mousedown", away);
			document.removeEventListener("keydown", escape);
		};
		// The refs are stable objects; `onDismiss` is a fresh closure each render over the same setter.
	}, [open]);
}
