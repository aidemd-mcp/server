/**
 * The viewer's local calendar date as `YYYY-MM-DD`: the day the timeline calls today. Built from the
 * local year, month and day, never from the UTC form, so 23:30 local is still that day.
 */
export default function toLocalDay(now: Date): string {
	const year = String(now.getFullYear()).padStart(4, "0");
	const month = String(now.getMonth() + 1).padStart(2, "0");
	const day = String(now.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}
