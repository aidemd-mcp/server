import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/** A usable `created` starts with a `YYYY-MM-DD` date, so strings of that form sort by time. */
const CREATED_PATTERN = /^\d{4}-\d{2}-\d{2}/;

/** The `created` stamp of a task, or null when it has none a date can be read from (unreadable notes, notes without one, free text). */
function createdOf(task: BoardTask): string | null {
	if (task.state !== "readable" || task.created === undefined) return null;
	return CREATED_PATTERN.test(task.created) ? task.created : null;
}

/**
 * Orders tasks by `created`, newest first. A task without a usable `created` (one not starting
 * `YYYY-MM-DD`) and an unreadable note come after every dated one; ties, and tasks with none, by slug.
 * Pure; never throws.
 */
export default function compareCreated(left: BoardTask, right: BoardTask): number {
	const leftCreated = createdOf(left);
	const rightCreated = createdOf(right);
	if (leftCreated !== rightCreated) {
		if (leftCreated === null) return 1;
		if (rightCreated === null) return -1;
		return leftCreated < rightCreated ? 1 : -1;
	}
	return left.slug.localeCompare(right.slug);
}
