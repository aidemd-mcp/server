import BOARD_COLUMNS from "@/service/observer/kanban/shared/columns/index.js";
import SPRINT_COLUMNS from "@/service/observer/kanban/shared/sprintColumns/index.js";
import MIGRATE_HINT from "@/service/observer/kanban/shared/migrateHint/index.js";
import locateBoard from "@/service/observer/kanban/shared/locateBoard/index.js";
import detectLayout from "@/service/observer/kanban/shared/detectLayout/index.js";
import readSessionKanban from "@/service/observer/kanban/shared/readSessionKanban/index.js";
import readSprints from "@/service/observer/kanban/shared/readSprints/index.js";
import pickBoardSprint from "@/service/observer/kanban/shared/pickBoardSprint/index.js";
import dedupeTasks from "@/service/observer/kanban/shared/dedupeTasks/index.js";
import findCopies from "@/service/observer/kanban/shared/findCopies/index.js";
import markDuplicated from "@/service/observer/kanban/shared/markDuplicated/index.js";
import readColumn from "@/service/observer/kanban/shared/readColumn/index.js";
import markOutOfSprint from "@/service/observer/kanban/board/read/markOutOfSprint/index.js";
import type { BoardResult, ReportedLocation } from "@/service/observer/kanban/types/index.js";

/**
 * Reads the project's kanban board for the observer, in whichever layout its folder uses. A legacy
 * board (no `sprints/` folder) reads as it always did: the five columns, each task with its title,
 * slug, priority, type and tags, plus the migrate hint. A sprint board shows the four columns of the
 * active sprint with its name and dates (or none, or a conflict of several), a slug kept once across
 * the columns, in `backlog/` or in `archive/` and marked `duplicated`, and every task outside the
 * active sprint marked `out-of-sprint`; no note in `backlog/` or `archive/` is read here, only
 * whether a column task's slug also sits there. Tasks are marked when the session
 * record names them and unreadable when their note cannot be parsed. Answers `unavailable` (reason
 * and hint) when the board cannot be located: its folder comes from the kanban field of the
 * project's brain config (or `kanbanOverride`, the kanban folder the user gave), its tag from the
 * reported location. Never throws; never writes.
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

	// 3. The layout decides which reading applies.
	const layout = await detectLayout({ boardFolder: located.boardFolder });

	// 4. Legacy boards read exactly as before: five columns, no dedupe, no marks, no sprint.
	if (layout === "legacy") {
		const columns = await Promise.all(
			BOARD_COLUMNS.map(async ({ id, label }) => ({
				id,
				label,
				tasks: await readColumn({ boardFolder: located.boardFolder, column: id, sessionKanban }),
			})),
		);
		return {
			state: "available",
			kanbanTag: located.kanbanTag,
			boardFolder: located.boardFolder,
			columns,
			layout: "legacy",
			hint: MIGRATE_HINT,
		};
	}

	// 5. Sprint boards: which sprint the board shows comes from the sprint notes' own status.
	const sprint = pickBoardSprint(await readSprints({ boardFolder: located.boardFolder }));

	// 6. Read the four columns and keep each slug once (first column wins). No note in backlog/ or
	// archive/ is read: only whether a kept slug also sits there is looked up, so the cost never
	// follows the archive's size. Then mark what is outside the sprint.
	const columnTasks = await Promise.all(
		SPRINT_COLUMNS.map(({ id }) => readColumn({ boardFolder: located.boardFolder, column: id, sessionKanban })),
	);
	const kept = dedupeTasks(columnTasks.flat());
	const copies = await findCopies({
		boardFolder: located.boardFolder,
		slugs: kept.map((task) => task.slug),
		folders: ["backlog", "archive"],
	});
	const tasks = markOutOfSprint({ tasks: markDuplicated({ tasks: kept, slugs: copies }), sprint });

	// 7. Hand the board back, each task in the column folder it was kept from.
	return {
		state: "available",
		kanbanTag: located.kanbanTag,
		boardFolder: located.boardFolder,
		columns: SPRINT_COLUMNS.map(({ id, label }) => ({ id, label, tasks: tasks.filter((task) => task.column === id) })),
		layout: "sprint",
		sprint,
	};
}
