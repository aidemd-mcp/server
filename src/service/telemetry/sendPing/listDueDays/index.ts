import shift from "@/util/utcDate/shift/index.js";

const CATCH_UP_DAYS = 7;

/**
 * The finished UTC days a send pass may handle, oldest first (brief commitment 10):
 * `today - 7 … today - 1`, keeping only days later than `lastHandledDay` and later
 * than `enabledSince` (a null bound keeps everything). Today is never a candidate,
 * the enabling day is never sent, and days older than the window are dropped.
 *
 * `YYYY-MM-DD` dates order the same as strings, so the bounds compare directly.
 */
export default function listDueDays({
	today,
	lastHandledDay,
	enabledSince,
}: {
	today: string;
	lastHandledDay: string | null;
	enabledSince: string | null;
}): string[] {
	return Array.from({ length: CATCH_UP_DAYS }, (_, index) => shift({ day: today, days: index - CATCH_UP_DAYS }))
		.filter((day) => lastHandledDay === null || day > lastHandledDay)
		.filter((day) => enabledSince === null || day > enabledSince);
}
