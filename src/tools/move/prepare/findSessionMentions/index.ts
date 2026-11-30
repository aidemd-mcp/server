import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { SessionMentions } from "../../types/index.js";

const MAX_EXCERPT = 160;

/** Builds the matcher for `rel` as a whole path: either separator, and no path, word or dotted-name characters stuck to either end. */
function buildMatcher(rel: string): RegExp {
	const body = rel
		.split("/")
		.map((segment) => segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
		.join("[\\\\/]");
	return new RegExp(`(?<![\\w\\-./\\\\])(?:\\.[\\\\/])?${body}(?![\\w\\-]|\\.\\w)`);
}

/** Up to 160 characters of the line around the first match, centered on it. */
function excerptAround({ text, index, length }: { text: string; index: number; length: number }): string {
	const room = Math.max(0, MAX_EXCERPT - length);
	const start = Math.max(0, index - Math.floor(room / 2));
	return text.slice(start, start + MAX_EXCERPT);
}

/**
 * Reads `.aide/session.aide`, never writes it, and lists every line that names the old path `rel` as a whole path.
 * A missing record is `absent` and one that cannot be read is `unreadable`: both are states the report states, never failures.
 */
export default async function findSessionMentions({ root, rel }: { root: string; rel: string }): Promise<SessionMentions> {
	const content = await readFile(join(root, ".aide", "session.aide"), "utf8").catch((error: NodeJS.ErrnoException) =>
		error.code === "ENOENT" || error.code === "ENOTDIR" ? null : undefined,
	);
	if (content === null) return { state: "absent" };
	if (content === undefined) return { state: "unreadable" };

	const matcher = buildMatcher(rel);
	const lines = content.split(/\r?\n/).flatMap((text, index) => {
		const match = matcher.exec(text);
		if (match === null) return [];
		return [{ line: index + 1, excerpt: excerptAround({ text, index: match.index, length: match[0].length }) }];
	});
	return { state: "read", lines };
}
