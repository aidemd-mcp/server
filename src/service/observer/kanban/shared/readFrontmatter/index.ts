import { parse } from "yaml";
import splitFrontmatter from "@/service/observer/kanban/shared/splitFrontmatter/index.js";

/**
 * Reads the YAML frontmatter of a note. `ok` carries the parsed mapping and the text after the block;
 * `error` carries the reason: `no frontmatter`, `frontmatter does not parse: <message>` or
 * `frontmatter is not a mapping`. Never throws.
 */
export default function readFrontmatter(
	markdown: string,
): { state: "ok"; data: Record<string, unknown>; body: string } | { state: "error"; reason: string } {
	const extracted = splitFrontmatter(markdown);
	if (!extracted) return { state: "error", reason: "no frontmatter" };

	let parsed: unknown;
	try {
		parsed = parse(extracted.block);
	} catch (error) {
		return {
			state: "error",
			reason: `frontmatter does not parse: ${error instanceof Error ? error.message : String(error)}`,
		};
	}
	if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
		return { state: "error", reason: "frontmatter is not a mapping" };
	}
	return { state: "ok", data: parsed as Record<string, unknown>, body: extracted.body };
}
