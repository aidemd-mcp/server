import type { Board } from "@/types/index.js";
import type { BoardToolbarModel } from "@/observer/page/types/index.js";
import formatSprintDates from "@/observer/page/SessionView/buildBoardModel/buildToolbar/formatSprintDates/index.js";
import formatSprintDay from "@/observer/page/SessionView/buildBoardModel/buildToolbar/formatSprintDay/index.js";

/** Sprint names as a sentence subject: `a and b`, and `a, b and c` from three. */
function joinNames({ names }: { names: string[] }): string {
	if (names.length <= 2) return names.join(" and ");
	return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * The line over the board's columns, already worded. An old-layout board carries the reader's
 * migrate hint as it is. A sprint board names its active sprint with dates and goal; with none
 * active it says so and offers the next planned sprint (named with its start when it has one), or
 * says none is planned; with several marked active it names them and says a start or close did not
 * finish.
 */
export default function buildToolbar({ board }: { board: Board }): BoardToolbarModel {
	if (board.layout === "legacy") return { kind: "legacy", hint: board.hint };

	const { sprint } = board;
	if (sprint.state === "active") {
		return {
			kind: "sprint",
			name: `Sprint ${sprint.sprint.name}`,
			dates: formatSprintDates({ start: sprint.sprint.start, end: sprint.sprint.end }),
			goal: sprint.sprint.goal ?? null,
		};
	}
	if (sprint.state === "none") {
		if (sprint.next === null) return { kind: "none", next: null };
		const { name, start } = sprint.next;
		const label = start === undefined ? `Next: ${name}` : `Next: ${name}, planned from ${formatSprintDay({ date: start })}`;
		return { kind: "none", next: { name, label } };
	}
	const names = sprint.active.map((entry) => entry.name);
	const verb = names.length > 2 ? "are all" : "are both";
	return { kind: "conflict", text: `${joinNames({ names })} ${verb} marked active. A sprint start or close did not finish.` };
}
