import type { BlockLine } from "../types/index.js";

/** The scalar text after `key:` on a line already known to match, trimmed. */
export default function readLineScalar({
	line,
	key,
}: {
	line: BlockLine;
	key: string;
}): string {
	return line.text.slice(key.length + 1).trim();
}
