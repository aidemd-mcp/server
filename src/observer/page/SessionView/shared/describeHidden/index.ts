/** How many rows a filter holds back, as the line beside `Show all`: `1 row hidden`, `3 rows hidden`. */
export default function describeHidden({ count }: { count: number }): string {
	return `${count} ${count === 1 ? "row" : "rows"} hidden`;
}
