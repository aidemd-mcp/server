/** One line inside the frontmatter block, addressed by offsets on the original string. */
export interface BlockLine {
	/** The line's text with its terminator (`\n` or `\r\n`) removed. */
	text: string;
	/** Offset of the first character of the line. */
	start: number;
	/** Offset just past the last character of the text, terminator excluded. */
	end: number;
	/** Offset just past the line's terminator: where a new line can be inserted after this one. */
	termEnd: number;
}

/** The frontmatter block located on the original string: its YAML, its lines and where a first line can be inserted. */
export interface Block {
	yaml: string;
	lines: BlockLine[];
	/** Offset right after the opening `---` line, terminator included. */
	insertAt: number;
	/** Terminator of the opening `---` line. */
	eol: "\n" | "\r\n";
}
