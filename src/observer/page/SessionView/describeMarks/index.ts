import type { TaskMark } from "@/types/index.js";

/** The words of every mark the reader gives a task. */
const MARK_WORDS: Record<TaskMark, string> = {
	duplicated: "Duplicate",
	"unknown-sprint": "Unknown sprint",
	"unknown-epic": "Unknown epic",
};

/**
 * The reader's marks on a task as chip texts, in the order the reader gave them, so the board, the
 * backlog and the epics say the same words. No marks, no chips.
 */
export default function describeMarks(marks: TaskMark[] | undefined): string[] {
	if (marks === undefined) return [];
	return marks.map((mark) => MARK_WORDS[mark]);
}
