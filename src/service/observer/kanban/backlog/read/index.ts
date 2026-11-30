import openSprintBoard from "@/service/observer/kanban/shared/openSprintBoard/index.js";
import readSprints from "@/service/observer/kanban/shared/readSprints/index.js";
import readColumn from "@/service/observer/kanban/shared/readColumn/index.js";
import findCopies from "@/service/observer/kanban/shared/findCopies/index.js";
import markDuplicated from "@/service/observer/kanban/shared/markDuplicated/index.js";
import SPRINT_COLUMNS from "@/service/observer/kanban/shared/sprintColumns/index.js";
import groupBacklog from "@/service/observer/kanban/backlog/read/groupBacklog/index.js";
import type { BacklogResult, ReportedLocation } from "@/service/observer/kanban/types/index.js";

/**
 * Reads the project's backlog grouped by planned sprint, on request. Opens the sprint board (an
 * unavailable board passes through, a legacy board answers `not-set-up`), reads the `backlog/`
 * folder only, reads the sprint notes, and groups the tasks by each task's own `sprint` tag. A task
 * that also sits in a board column is left out (the board shows it); one whose only other copy is in
 * `archive/` stays, marked `duplicated`. Those copies are looked up by slug, never read.
 * Read-only; never throws.
 */
export default async function readBacklog({
	reported,
	kanbanOverride,
	projectRoot,
}: {
	reported: ReportedLocation | null;
	kanbanOverride?: string;
	projectRoot: string;
}): Promise<BacklogResult> {
	const opened = await openSprintBoard({ reported, kanbanOverride, projectRoot });
	if (opened.state !== "sprint") return opened;

	const backlogTasks = await readColumn({ boardFolder: opened.boardFolder, column: "backlog", sessionKanban: opened.sessionKanban });
	const onBoard = await findCopies({
		boardFolder: opened.boardFolder,
		slugs: backlogTasks.map((task) => task.slug),
		folders: SPRINT_COLUMNS.map(({ id }) => id),
	});
	const shown = backlogTasks.filter((task) => !onBoard.has(task.slug));
	const archived = await findCopies({ boardFolder: opened.boardFolder, slugs: shown.map((task) => task.slug), folders: ["archive"] });
	const tasks = markDuplicated({ tasks: shown, slugs: archived });
	const sprints = await readSprints({ boardFolder: opened.boardFolder });

	return { state: "available", kanbanTag: opened.kanbanTag, ...groupBacklog({ tasks, sprints }) };
}
