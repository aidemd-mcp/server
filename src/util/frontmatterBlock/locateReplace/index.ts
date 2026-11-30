import type { EditSite } from "../../governedValue/types/index.js";
import readLineScalar from "../readLineScalar/index.js";
import type { BlockLine } from "../types/index.js";

/** Whether the line after `index` is an indented continuation of the value on line `index`. */
function continues(lines: BlockLine[], index: number): boolean {
	const next = lines[index + 1];
	return next !== undefined && /^[ \t]+\S/.test(next.text);
}

/** Edit site for a key the parser found: replace the one line that holds it, or none when it spans lines or is a block scalar. */
export default function locateReplace({
	lines,
	index,
	key,
}: {
	lines: BlockLine[];
	index: number;
	key: string;
}): EditSite {
	const line = lines[index];
	if (line === undefined) return { kind: "none", reason: "multi-line" };
	if (/^[>|]/.test(readLineScalar({ line, key }))) return { kind: "none", reason: "multi-line" };
	if (continues(lines, index)) return { kind: "none", reason: "multi-line" };
	return { kind: "replace", start: line.start, end: line.end };
}
