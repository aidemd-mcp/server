import formatSprintDay from "@/observer/page/SessionView/buildBoardModel/buildToolbar/formatSprintDay/index.js";

/**
 * A sprint's dates as `23 Nov – 6 Dec`. A missing side reads `?`; a sprint with neither date has
 * no dates line, so the result is null.
 */
export default function formatSprintDates({ start, end }: { start?: string; end?: string }): string | null {
	if (start === undefined && end === undefined) return null;
	const from = start === undefined ? "?" : formatSprintDay({ date: start });
	const to = end === undefined ? "?" : formatSprintDay({ date: end });
	return `${from} – ${to}`;
}
