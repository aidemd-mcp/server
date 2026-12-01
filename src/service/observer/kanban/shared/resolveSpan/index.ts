import type { SprintNote, Span } from "@/service/observer/kanban/types/index.js";

/** The only date form a span accepts. */
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** True when `value` is a real calendar date written `YYYY-MM-DD` (no `2026-02-30`, no time stamp). */
function isCalendarDate(value: string | undefined): value is string {
	if (value === undefined || !DATE_PATTERN.test(value)) return false;
	const parsed = new Date(`${value}T00:00:00.000Z`);
	return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * The span a sprint note covers, inclusive of its end day: only a readable note whose `start` and
 * `end` are both real `YYYY-MM-DD` dates with `start <= end` has one, whatever its status. Any other
 * note (unreadable, a side missing, an impossible date, a time stamp, reversed) has none. Pure; never throws.
 */
export default function resolveSpan(note: SprintNote): Span | null {
	if (note.state !== "readable") return null;
	if (!isCalendarDate(note.start) || !isCalendarDate(note.end)) return null;
	if (note.start > note.end) return null;
	return { start: note.start, end: note.end };
}
