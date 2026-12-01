import type { BoardTask } from "@/types/index.js";
import NO_EPIC from "@/observer/page/SessionView/shared/noEpic/index.js";

/**
 * Whether the epic filter lets a task through. Nothing chosen means all. A task matches by its
 * `epic`; the No epic choice takes a task with no epic, one naming an epic no note describes (the
 * reader marks it `unknown-epic`) and an unreadable note.
 */
export default function matchesEpics({ task, chosen }: { task: BoardTask; chosen: ReadonlySet<string> }): boolean {
	if (chosen.size === 0) return true;
	if (task.state === "unreadable") return chosen.has(NO_EPIC);
	if (task.epic === undefined || task.marks?.includes("unknown-epic")) return chosen.has(NO_EPIC);
	return chosen.has(task.epic);
}
