/**
 * The choices that are still among the options, in the order they were chosen. A choice whose option
 * left the read is dropped; when none is left the result is empty, which every filter reads as all.
 */
export default function keepKnown({ chosen, options }: { chosen: readonly string[]; options: readonly string[] }): string[] {
	const known = new Set(options);
	return chosen.filter((value) => known.has(value));
}
