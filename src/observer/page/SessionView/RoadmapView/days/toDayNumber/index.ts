const MS_PER_DAY = 86_400_000;

/**
 * A `YYYY-MM-DD` day as the whole days since 1970-01-01. Read as a UTC date so the count never moves
 * with the viewer's time zone or a daylight-saving change: the timeline does date-only arithmetic.
 */
export default function toDayNumber(day: string): number {
	const [year, month, date] = day.split("-").map(Number);
	return Date.UTC(year, month - 1, date) / MS_PER_DAY;
}
