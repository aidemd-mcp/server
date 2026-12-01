import openSprintBoard from "@/service/observer/kanban/shared/openSprintBoard/index.js";
import readSprints from "@/service/observer/kanban/shared/readSprints/index.js";
import readEpicNotes from "@/service/observer/kanban/shared/readEpicNotes/index.js";
import readTaskHeads from "@/service/observer/kanban/shared/readTaskHeads/index.js";
import dedupeTasks from "@/service/observer/kanban/shared/dedupeTasks/index.js";
import findCopies from "@/service/observer/kanban/shared/findCopies/index.js";
import markDuplicated from "@/service/observer/kanban/shared/markDuplicated/index.js";
import markUnknownEpic from "@/service/observer/kanban/shared/markUnknownEpic/index.js";
import TASK_FOLDERS from "@/service/observer/kanban/shared/taskFolders/index.js";
import compareCreated from "@/service/observer/kanban/backlog/read/compareCreated/index.js";
import groupBacklog from "@/service/observer/kanban/backlog/read/groupBacklog/index.js";
import listEpicOptions from "@/service/observer/kanban/backlog/read/listEpicOptions/index.js";
import type { BacklogResult, ReportedLocation } from "@/service/observer/kanban/types/index.js";

/**
 * Reads the project's backlog on request: every unarchived task, grouped by the sprint each is
 * tagged with, whatever folder it sits in. Opens the board (an unavailable board passes through; a
 * board with no `sprints/` folder has no sprints yet), reads the four column folders and `backlog/`
 * in lookup order, and keeps each slug once (a readable copy wins over an unreadable one), so a task
 * on the board is listed here with its folder in `column`. A slug that also has a note in `archive/`
 * is marked `duplicated`; those copies are looked up by slug, never read, and no note in `archive/`
 * is opened. A task naming an epic with no note is marked `unknown-epic`. Tasks are ordered by
 * `created`, newest first, then grouped by their own `sprint` (planned and active sprints as groups;
 * closed, unknown-status, unreadable and missing sprints in `otherSprints`; tasks with no sprint and
 * notes that cannot be parsed in `unassigned`). `epicOptions` lists every epic note for the page's
 * filter. Read-only; never throws.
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
	// 1. Open the board; stop when it is unavailable.
	const opened = await openSprintBoard({ reported, kanbanOverride, projectRoot });
	if (opened.state !== "sprint") return opened;

	// 2. Read every unarchived folder, and the sprint and epic notes, in parallel.
	const unarchived = TASK_FOLDERS.filter((folder) => folder !== "archive");
	const [folders, sprints, epicNotes] = await Promise.all([
		Promise.all(unarchived.map((column) => readTaskHeads({ boardFolder: opened.boardFolder, column, sessionKanban: opened.sessionKanban }))),
		readSprints({ boardFolder: opened.boardFolder }),
		readEpicNotes({ boardFolder: opened.boardFolder }),
	]);

	// 3. One copy per slug, marked when it also sits in archive/ (a lookup, never a read).
	const kept = dedupeTasks(folders.flat());
	const archived = await findCopies({ boardFolder: opened.boardFolder, slugs: kept.map((task) => task.slug), folders: ["archive"] });
	const tasks = markUnknownEpic({ tasks: markDuplicated({ tasks: kept, slugs: archived }), notes: epicNotes }).sort(compareCreated);

	return {
		state: "available",
		kanbanTag: opened.kanbanTag,
		...groupBacklog({ tasks, sprints }),
		epicOptions: listEpicOptions(epicNotes),
	};
}
