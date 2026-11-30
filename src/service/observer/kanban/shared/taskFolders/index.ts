import type { BoardLayout, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/**
 * The task folders a layout reads or searches, in lookup order: the first copy of a slug wins.
 * The sprint layout puts the four columns first, then `backlog/`, then `archive/`; the legacy
 * layout has its five columns and never an `archive/`.
 */
const TASK_FOLDERS = {
	sprint: ["todo", "in-progress", "in-review", "done", "backlog", "archive"],
	legacy: ["backlog", "todo", "in-progress", "in-review", "done"],
} as const satisfies Record<BoardLayout, readonly TaskFolderId[]>;

export default TASK_FOLDERS;
