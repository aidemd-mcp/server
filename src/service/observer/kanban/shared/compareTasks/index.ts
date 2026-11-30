import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/** Sort rank of a task: p0 first, unreadable notes after p3. */
function rankOf(task: BoardTask): number {
	return task.state === "readable" ? Number(task.priority.slice(1)) : 4;
}

/** The `updated` stamp of a task, "" when it has none (unreadable notes and notes without one). */
function updatedOf(task: BoardTask): string {
	return task.state === "readable" ? (task.updated ?? "") : "";
}

/** Orders tasks by priority, then newest `updated` first (missing last), then slug. */
export default function compareTasks(left: BoardTask, right: BoardTask): number {
	const byRank = rankOf(left) - rankOf(right);
	if (byRank !== 0) return byRank;

	const leftUpdated = updatedOf(left);
	const rightUpdated = updatedOf(right);
	if (leftUpdated !== rightUpdated) {
		if (leftUpdated === "") return 1;
		if (rightUpdated === "") return -1;
		return leftUpdated < rightUpdated ? 1 : -1;
	}
	return left.slug.localeCompare(right.slug);
}
