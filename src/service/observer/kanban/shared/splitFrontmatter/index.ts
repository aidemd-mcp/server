/**
 * Splits a note into the text between a leading `---` line and the next `---` line, and the text
 * after it; null when the note has no such block. The one place the frontmatter boundary is decided.
 */
export default function splitFrontmatter(markdown: string): { block: string; body: string } | null {
	const match = /^\s*---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n([\s\S]*))?$/.exec(markdown);
	if (!match) return null;
	return { block: match[1], body: match[2] ?? "" };
}
