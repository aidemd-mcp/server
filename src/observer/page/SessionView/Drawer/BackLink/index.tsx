import type { DrawerItem, SprintRef } from "@/observer/page/types/index.js";

/**
 * The `Back to <name>` button above a task's title when the task was opened from a sprint's details:
 * it opens that sprint again, with the epic the viewer had clicked (none when none was given).
 */
export default function BackLink({ from, onOpen }: { from: SprintRef; onOpen(item: DrawerItem): void }) {
	return (
		<button type="button" className="av-linkbtn d-back" onClick={() => onOpen({ kind: "sprint", name: from.name, ...(from.epic !== undefined && { epic: from.epic }) })}>
			Back to {from.name}
		</button>
	);
}
