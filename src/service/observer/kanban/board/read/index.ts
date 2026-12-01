import SPRINT_COLUMNS from "@/service/observer/kanban/shared/sprintColumns/index.js";
import locateBoard from "@/service/observer/kanban/shared/locateBoard/index.js";
import readSessionKanban from "@/service/observer/kanban/shared/readSessionKanban/index.js";
import readSprints from "@/service/observer/kanban/shared/readSprints/index.js";
import pickBoardSprint from "@/service/observer/kanban/shared/pickBoardSprint/index.js";
import dedupeTasks from "@/service/observer/kanban/shared/dedupeTasks/index.js";
import findCopies from "@/service/observer/kanban/shared/findCopies/index.js";
import markDuplicated from "@/service/observer/kanban/shared/markDuplicated/index.js";
import readColumn from "@/service/observer/kanban/shared/readColumn/index.js";
import keepActiveSprint from "@/service/observer/kanban/board/read/keepActiveSprint/index.js";
import type { BoardResult, ReportedLocation } from "@/service/observer/kanban/types/index.js";

/**
 * Reads the project's kanban board for the observer. The board shows the four columns holding only
 * the tasks whose own `sprint` is the active sprint (any active one when several are, none when
 * there is none), with the sprint's name and dates (or none, or a conflict of several; a board with
 * no `sprints/` folder has no sprints yet and reads as none). Each task carries its title, slug,
 * priority, type and tags, and is marked when the session record names it. A slug is kept once
 * across the columns (a readable copy wins over an unreadable one) and marked `duplicated` when it
 * has another copy in a column, in `backlog/` or in `archive/`. A note that cannot be parsed, and
 * a task of another sprint or of none, is not on the board: the backlog lists them. Only a shown
 * task's slug is looked up in `backlog/` and `archive/`, by one `lstat` per folder; no note there is
 * read. Answers `unavailable` (reason and hint) when the board cannot be located: its folder comes
 * from the kanban field of the project's brain config (or `kanbanOverride`, the kanban folder the
 * user gave), its tag from the reported location. Never throws; never writes.
 */
export default async function read({
	reported,
	kanbanOverride,
	projectRoot,
}: {
	reported: ReportedLocation | null;
	kanbanOverride?: string;
	projectRoot: string;
}): Promise<BoardResult> {
	// 1. Locate the board from the project's brain config and the user's override; stop when it is missing.
	const located = await locateBoard({ projectRoot, reported, kanbanOverride });
	if (located.state === "unavailable") return located;

	// 2. The session record's Kanban section says which tasks the session touched.
	const sessionKanban = await readSessionKanban({ projectRoot });

	// 3. Which sprint the board shows comes from the sprint notes' own status; no notes means none.
	const sprint = pickBoardSprint(await readSprints({ boardFolder: located.boardFolder }));

	// 4. Read the four columns, keep each slug once (a readable copy first, then the first column),
	// then keep only the tasks of the active sprint. Only those are looked up in backlog/ and
	// archive/, so no `lstat` is spent on a task that is not shown and the cost never follows the
	// archive's size.
	const columnTasks = await Promise.all(
		SPRINT_COLUMNS.map(({ id }) => readColumn({ boardFolder: located.boardFolder, column: id, sessionKanban })),
	);
	const kept = keepActiveSprint({ tasks: dedupeTasks(columnTasks.flat()), sprint });
	const copies = await findCopies({
		boardFolder: located.boardFolder,
		slugs: kept.map((task) => task.slug),
		folders: ["backlog", "archive"],
	});
	const tasks = markDuplicated({ tasks: kept, slugs: copies });

	// 5. Hand the board back, each task in the column folder it was kept from.
	return {
		state: "available",
		kanbanTag: located.kanbanTag,
		boardFolder: located.boardFolder,
		columns: SPRINT_COLUMNS.map(({ id, label }) => ({ id, label, tasks: tasks.filter((task) => task.column === id) })),
		sprint,
	};
}
