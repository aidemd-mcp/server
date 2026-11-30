import splitFrontmatter from "@/service/observer/kanban/shared/splitFrontmatter/index.js";
import scanFrontmatter from "@/service/observer/kanban/shared/scanFrontmatter/index.js";
import buildBoardTask from "@/service/observer/kanban/shared/buildBoardTask/index.js";
import parseTaskNote from "@/service/observer/kanban/shared/parseTaskNote/index.js";
import type { BoardTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/**
 * Parses one task note for the planning views: the same answer as `parseTaskNote`, reached without the
 * YAML parser when the note's frontmatter is flat enough for `scanFrontmatter`. A note that does not
 * split, or whose block the scanner declines, goes to `parseTaskNote`, so every unreadable reason and
 * every unusual block is today's answer. Never throws.
 */
export default function parseTaskHead({
	slug,
	column,
	markdown,
	inSession,
}: {
	slug: string;
	column: TaskFolderId;
	markdown: string;
	inSession: boolean;
}): BoardTask {
	const split = splitFrontmatter(markdown);
	const data = split ? scanFrontmatter(split.block) : null;
	if (!split || !data) return parseTaskNote({ slug, column, markdown, inSession });

	return buildBoardTask({ slug, column, data, body: split.body, inSession });
}
