import { join } from "node:path";
import SPRINT_COLUMNS from "@/service/observer/kanban/shared/sprintColumns/index.js";
import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** The folder of the project folder that holds the four columns; this is the one place the segment is written. */
const BOARD_SEGMENT = "board";

/**
 * Where a task folder lies under the project folder: a column (a member of `SPRINT_COLUMNS`) is
 * `<boardFolder>/board/<folder>`, any other task folder (`backlog`, `archive`) is `<boardFolder>/<folder>`.
 * Pure: builds the path, touches no file system.
 */
export default function resolveTaskFolder({ boardFolder, folder }: { boardFolder: string; folder: TaskFolderId }): string {
	const isColumn = SPRINT_COLUMNS.some((column) => column.id === folder);
	return isColumn ? join(boardFolder, BOARD_SEGMENT, folder) : join(boardFolder, folder);
}
