const MS_PER_DAY = 86_400_000;

/** Whole days since 1970-01-01 back as `YYYY-MM-DD`; the inverse of `toDayNumber`. */
export default function toDayText(day: number): string {
	return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}
