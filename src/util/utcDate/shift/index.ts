import format from "../format/index.js";
import isDate from "../isDate/index.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * The UTC date `days` away from `day` (negative is earlier). Throws on a
 * `day` that is not a real "YYYY-MM-DD" date: that is a caller bug, not a
 * condition to recover from.
 */
export default function shift({ day, days }: { day: string; days: number }): string {
	if (!isDate(day)) throw new Error(`utcDate/shift: "${day}" is not a YYYY-MM-DD date`);

	const midnight = new Date(`${day}T00:00:00.000Z`);
	return format({ at: new Date(midnight.getTime() + days * MS_PER_DAY) });
}
