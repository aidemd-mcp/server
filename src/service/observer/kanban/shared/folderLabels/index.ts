import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** The display label of every task folder, `archive` included, so a view never falls back to a raw folder id. */
const FOLDER_LABELS = {
	backlog: "Backlog",
	todo: "Todo",
	"in-progress": "In Progress",
	"in-review": "In Review",
	done: "Done",
	archive: "Archived",
} as const satisfies Record<TaskFolderId, string>;

export default FOLDER_LABELS;
