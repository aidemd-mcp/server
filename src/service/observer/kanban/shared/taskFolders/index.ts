import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";

/**
 * The task folders a board reads or searches, in lookup order: the first copy of a slug wins.
 * The four columns come first, then `backlog/`, then `archive/`. A folder missing on disk is empty.
 */
const TASK_FOLDERS: readonly TaskFolderId[] = ["todo", "in-progress", "in-review", "done", "backlog", "archive"];

export default TASK_FOLDERS;
