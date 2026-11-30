import type { BlockLine } from "../types/index.js";

/** Index of the first column-0 `key: …` line in the block, or -1 when no single line holds the key. */
export default function findKeyLine({
	lines,
	key,
}: {
	lines: BlockLine[];
	key: string;
}): number {
	const pattern = new RegExp(`^${key}:(?:[ \\t]+(.*))?$`);
	return lines.findIndex((line) => pattern.test(line.text));
}
