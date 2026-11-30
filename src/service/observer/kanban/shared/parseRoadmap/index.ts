import type { ParsedRoadmap } from "@/service/observer/kanban/types/index.js";

/** The first wiki link of a line, capturing its raw target. */
const WIKI_LINK = /\[\[([^\]]*)\]\]/;

/** A numbered list item: optional indent, digits, a dot, a space. */
const NUMBERED_ITEM = /^\s*\d+\.\s/;

/** The heading text that starts the Unplanned section. */
const UNPLANNED = "unplanned";

/** The last path segment of the first wiki link in `text` (alias, heading and `.md` dropped), or null when it has none. */
function linkedSlug(text: string): string | null {
	const target = WIKI_LINK.exec(text)?.[1];
	if (target === undefined) return null;

	const path = target.split("|")[0]!.split("#")[0]!.trim().replace(/\.md$/, "");
	const slug = path.split("/").pop()!.trim();
	return slug === "" ? null : slug;
}

/**
 * Reads `roadmap.md` into its epic sections and the Unplanned list. A `## ` heading starts a section:
 * `Unplanned` (any case) is the Unplanned section, any other heading names its epic by the heading's
 * first wiki link, or by its text when it has none. A numbered item contributes the slug of its first
 * wiki link; items without a link and every other line are ignored, as is anything before the first
 * heading. Pure; never throws.
 */
export default function parseRoadmap(markdown: string): ParsedRoadmap {
	const parsed: ParsedRoadmap = { sections: [], unplanned: [] };
	let current: string[] | null = null;

	for (const line of markdown.split(/\r?\n/)) {
		if (line.startsWith("## ")) {
			const text = line.slice(3).trim();
			if (text.toLowerCase() === UNPLANNED) {
				current = parsed.unplanned;
				continue;
			}
			const entries: string[] = [];
			parsed.sections.push({ epicSlug: linkedSlug(text) ?? text, entries });
			current = entries;
			continue;
		}

		if (current === null || !NUMBERED_ITEM.test(line)) continue;
		const slug = linkedSlug(line);
		if (slug !== null) current.push(slug);
	}
	return parsed;
}
