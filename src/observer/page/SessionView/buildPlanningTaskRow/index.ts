import type { BoardTask } from "@/types/index.js";
import type { PlanningTaskRow } from "@/observer/page/types/index.js";
import describeMarks from "@/observer/page/SessionView/describeMarks/index.js";

/**
 * One task as a row of a planning list: a readable note gives its title, priority and epic; an
 * unreadable one keeps its slug as the title and carries the observer's reason. The reader's marks
 * become chips (`aboveBlockers` names the blockers an `above-blocker` mark refers to).
 */
export default function buildPlanningTaskRow({ task, aboveBlockers }: { task: BoardTask; aboveBlockers?: string[] }): PlanningTaskRow {
	const chips = describeMarks(task.marks, aboveBlockers);
	if (task.state === "unreadable") return { slug: task.slug, title: task.slug, priority: null, epic: null, chips, unreadable: task.reason };
	return { slug: task.slug, title: task.title, priority: task.priority, epic: task.epic ?? null, chips, unreadable: null };
}
