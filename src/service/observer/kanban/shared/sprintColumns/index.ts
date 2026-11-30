import type { BoardColumn, SprintColumnId } from "@/service/observer/kanban/types/index.js";

/** The sprint layout's four board columns in display order. `backlog/` and `archive/` are not board columns: the backlog is its own read and the archive feeds counts and lookup only. */
const SPRINT_COLUMNS = [
	{ id: "todo", label: "Todo" },
	{ id: "in-progress", label: "In Progress" },
	{ id: "in-review", label: "In Review" },
	{ id: "done", label: "Done" },
] as const satisfies readonly { id: SprintColumnId; label: BoardColumn["label"] }[];

export default SPRINT_COLUMNS;
