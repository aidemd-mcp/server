import type { BoardTask } from "@/types/index.js";
import type { PlanningTaskRow } from "@/observer/page/types/index.js";
import describeMarks from "@/observer/page/SessionView/describeMarks/index.js";

/**
 * One task as a row of a planning list: a readable note gives its title, priority and epic; an
 * unreadable one keeps its slug as the title and carries the observer's reason. The reader's marks
 * become chips. The sprint badge starts null; a view that names the task's sprint sets it.
 */
export default function buildPlanningTaskRow({ task }: { task: BoardTask }): PlanningTaskRow {
	const chips = describeMarks(task.marks);
	if (task.state === "unreadable") return { slug: task.slug, title: task.slug, priority: null, epic: null, chips, unreadable: task.reason, sprint: null };
	return { slug: task.slug, title: task.title, priority: task.priority, epic: task.epic ?? null, chips, unreadable: null, sprint: null };
}
