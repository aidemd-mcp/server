const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * A sprint date as the day and month in words (`2026-11-23` becomes `23 Nov`), with no year and no
 * leading zero. A value that is not `YYYY-MM-DD` is returned as the reader gave it.
 */
export default function formatSprintDay({ date }: { date: string }): string {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
	if (match === null) return date;
	const month = MONTHS[Number(match[2]) - 1];
	if (month === undefined) return date;
	return `${Number(match[3])} ${month}`;
}
