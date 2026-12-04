const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * True only for a real calendar date written "YYYY-MM-DD". The string must
 * round-trip through a UTC date unchanged, so `2026-02-30` and `2026-13-01`
 * are rejected along with anything that is not shaped like a date.
 */
export default function isDate(value: string): boolean {
	if (!DATE_PATTERN.test(value)) return false;

	const parsed = new Date(`${value}T00:00:00.000Z`);
	if (Number.isNaN(parsed.getTime())) return false;

	return parsed.toISOString().slice(0, 10) === value;
}
