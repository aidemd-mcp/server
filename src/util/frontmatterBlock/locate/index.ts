import type { Block, BlockLine } from "../types/index.js";

/**
 * Finds the frontmatter block with the same rule as `parseFrontmatter`: after
 * leading whitespace (a BOM counts) the content starts with `---` and the block
 * closes at the first `\n---`. Offsets address the original string, so edits
 * computed from them keep every other byte. Returns null when there is no block.
 */
export default function locate(content: string): Block | null {
	const trimmed = content.trimStart();
	if (!trimmed.startsWith("---")) return null;

	const openStart = content.length - trimmed.length;
	const afterOpen = trimmed.slice(3);
	const closeIndex = afterOpen.indexOf("\n---");
	if (closeIndex === -1) return null;

	const bodyEnd = openStart + 3 + closeIndex;
	const openLineBreak = content.indexOf("\n", openStart + 3);
	const insertAt = openLineBreak + 1;
	const eol = content[openLineBreak - 1] === "\r" ? "\r\n" : "\n";

	const lines: BlockLine[] = [];
	if (insertAt <= bodyEnd) {
		let offset = insertAt;
		for (const raw of content.slice(insertAt, bodyEnd).split("\n")) {
			const text = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
			lines.push({
				text,
				start: offset,
				end: offset + text.length,
				termEnd: offset + raw.length + 1,
			});
			offset += raw.length + 1;
		}
	}

	// The closing \n belongs to the delimiter, so a CRLF block ends in a bare \r; normalize endings for the parser only.
	const yaml = afterOpen.slice(0, closeIndex).replace(/\r\n?/g, "\n");
	return { yaml, lines, insertAt, eol };
}
