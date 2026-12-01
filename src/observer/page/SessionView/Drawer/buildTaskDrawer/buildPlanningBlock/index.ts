import type { DrawerBlockModel, DrawerKvRow, TaskNote } from "@/observer/page/types/index.js";

/**
 * The `Planning` block of a task drawer: Sprint, Epic and Target as text, Blocked by and Related as
 * references to other tasks (a slug in `missingRefs` is marked missing), each row only when the
 * note sets it. Null when no field is set or the note is unreadable.
 */
export default function buildPlanningBlock({ task, missingRefs }: { task: TaskNote["task"]; missingRefs: readonly string[] }): DrawerBlockModel | null {
	if (task.state !== "readable") return null;
	const missing = new Set(missingRefs);
	const rows: DrawerKvRow[] = [];
	if (task.sprint !== undefined) rows.push({ key: "Sprint", value: task.sprint, mono: false });
	if (task.epic !== undefined) rows.push({ key: "Epic", value: task.epic, mono: false });
	if (task.target !== undefined) rows.push({ key: "Target", value: task.target, mono: false });
	if (task.blockedBy !== undefined && task.blockedBy.length > 0) {
		rows.push({ key: "Blocked by", refs: task.blockedBy.map((slug) => ({ slug, missing: missing.has(slug) })) });
	}
	if (task.related !== undefined && task.related.length > 0) {
		rows.push({ key: "Related", refs: task.related.map((slug) => ({ slug, missing: missing.has(slug) })) });
	}
	return rows.length === 0 ? null : { heading: "Planning", icon: "flag", badge: null, type: "kv", rows };
}
