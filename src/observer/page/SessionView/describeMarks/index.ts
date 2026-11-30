import type { TaskMark } from "@/types/index.js";

/** The words of every mark but `above-blocker`, which names the blockers. */
const MARK_WORDS: Record<Exclude<TaskMark, "above-blocker">, string> = {
	"out-of-sprint": "Not in this sprint",
	duplicated: "Duplicate",
	"unknown-sprint": "Unknown sprint",
	"unknown-epic": "Unknown epic",
	unranked: "Unranked",
};

/**
 * The reader's marks on a task as chip texts, in the order the reader gave them, so the board, the
 * backlog and the roadmap say the same words. `above-blocker` makes one chip per entry of
 * `aboveBlockers` (`Above its blocker <slug>`), or one `Above its blocker` when none is named.
 * No marks, no chips.
 */
export default function describeMarks(marks: TaskMark[] | undefined, aboveBlockers?: string[]): string[] {
	if (marks === undefined) return [];
	return marks.flatMap((mark) => {
		if (mark !== "above-blocker") return [MARK_WORDS[mark]];
		if (aboveBlockers === undefined || aboveBlockers.length === 0) return ["Above its blocker"];
		return aboveBlockers.map((slug) => `Above its blocker ${slug}`);
	});
}
