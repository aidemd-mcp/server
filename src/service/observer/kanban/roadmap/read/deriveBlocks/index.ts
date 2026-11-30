import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/**
 * Inverts the tasks' `blockedBy` lists into "what does this task block": each slug a readable task
 * names in `blockedBy` maps back to that task. Each value is sorted and unique. Slugs that block
 * nothing have no entry; unreadable tasks contribute nothing. Pure; never throws.
 */
export default function deriveBlocks(tasks: BoardTask[]): Map<string, string[]> {
	const blocks = new Map<string, Set<string>>();

	for (const task of tasks) {
		if (task.state !== "readable") continue;
		for (const blocker of task.blockedBy ?? []) {
			const blocked = blocks.get(blocker) ?? new Set<string>();
			blocked.add(task.slug);
			blocks.set(blocker, blocked);
		}
	}

	return new Map([...blocks].map(([blocker, blocked]) => [blocker, [...blocked].sort()]));
}
