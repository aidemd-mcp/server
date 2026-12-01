import type { ReadableTask } from "@/types/index.js";
import type { TaskCardModel } from "@/observer/page/types/index.js";
import describeMarks from "@/observer/page/SessionView/describeMarks/index.js";

/**
 * One task as its card: its title, priority and type, and the reader's marks as `chips` (empty when
 * it gave none). `linked` is the session record's naming or a `task` event of the focused session.
 */
export default function buildTaskCard({ task, linked }: { task: ReadableTask; linked: boolean }): TaskCardModel {
	return { slug: task.slug, title: task.title, priority: task.priority, type: task.type ?? null, linked, chips: describeMarks(task.marks) };
}
