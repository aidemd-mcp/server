import formatSprintDay from "@/observer/page/SessionView/buildBoardModel/buildToolbar/formatSprintDay/index.js";

/**
 * A day as `6 Dec`, with the year appended (`4 Jan 2027`) when it is not in `today`'s year, so a
 * timeline running across a year end never leaves a date ambiguous.
 */
export default function formatDay({ day, today }: { day: string; today: string }): string {
	const text = formatSprintDay({ date: day });
	return day.slice(0, 4) === today.slice(0, 4) ? text : `${text} ${day.slice(0, 4)}`;
}
