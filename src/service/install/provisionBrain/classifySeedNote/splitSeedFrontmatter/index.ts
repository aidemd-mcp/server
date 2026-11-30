/**
 * Returns the body of a seed note's text: what follows its leading `---`
 * frontmatter block. A seeded note's frontmatter becomes real note frontmatter
 * when the seed is written, so the text read back from the brain is the body
 * (or the whole file, depending on the reader); comparing bodies makes both
 * readings equal.
 *
 * Line endings are normalized to LF and leading blank lines are dropped before
 * looking for the block. When the text then opens with a `---` line closed by a
 * later `---` line, the text after the closing line is returned (LF endings);
 * otherwise the text is returned exactly as given. Pure.
 */
export default function splitSeedFrontmatter(text: string): string {
	const lines = text.replace(/\r\n?/g, "\n").replace(/^\n+/, "").split("\n");
	if (lines[0]?.trimEnd() !== "---") return text;
	const closing = lines.findIndex((line, index) => index > 0 && line.trimEnd() === "---");
	if (closing === -1) return text;
	return lines.slice(closing + 1).join("\n");
}
