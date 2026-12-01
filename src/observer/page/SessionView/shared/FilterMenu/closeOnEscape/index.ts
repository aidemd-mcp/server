/**
 * Closes an open menu on Escape and keeps that key to itself: the event stops here, so the drawer's own
 * window-level Escape never sees it. Any other key, or Escape on a closed menu, is left alone.
 * Returns whether it took the key.
 */
export default function closeOnEscape({
	event,
	open,
	close,
}: {
	event: { key: string; stopPropagation(): void };
	open: boolean;
	close(): void;
}): boolean {
	if (!open || event.key !== "Escape") return false;
	event.stopPropagation();
	close();
	return true;
}
