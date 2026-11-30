import buildBoardTask from "@/service/observer/kanban/shared/buildBoardTask/index.js";
import readFrontmatter from "@/service/observer/kanban/shared/readFrontmatter/index.js";
import type { BoardTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/**
 * Parses one kanban task note into a board task. A note without a parseable frontmatter mapping is
 * `unreadable` with the reason; a missing title or unknown priority falls back (slug, p2) and stays readable. Never throws.
 */
export default function parseTaskNote({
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
	const unreadable = (reason: string): BoardTask => ({ state: "unreadable", slug, column, reason, inSession });

	const read = readFrontmatter(markdown);
	if (read.state === "error") return unreadable(read.reason);

	return buildBoardTask({ slug, column, data: read.data, body: read.body, inSession });
}
