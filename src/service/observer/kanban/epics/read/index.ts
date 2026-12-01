import openSprintBoard from "@/service/observer/kanban/shared/openSprintBoard/index.js";
import readAllTasks from "@/service/observer/kanban/shared/readAllTasks/index.js";
import readEpicNotes from "@/service/observer/kanban/shared/readEpicNotes/index.js";
import readSprints from "@/service/observer/kanban/shared/readSprints/index.js";
import buildEpicEntries from "@/service/observer/kanban/shared/buildEpicEntries/index.js";
import markUnknownSprint from "@/service/observer/kanban/shared/markUnknownSprint/index.js";
import orderEpics from "@/service/observer/kanban/shared/orderEpics/index.js";
import sortEpicTasks from "@/service/observer/kanban/epics/read/sortEpicTasks/index.js";
import type { EpicsResult, ReportedLocation } from "@/service/observer/kanban/types/index.js";

/**
 * Reads the project's epics with derived counts, status and tasks, on request. Opens the board (an
 * unavailable board passes through; a missing `epics/` folder has no epics), then reads every task
 * folder, the epic notes and the sprint notes in parallel. Epics come in roadmap order (earliest
 * span first, no span last); each lists every task naming it, archived ones included, ordered by the
 * start of its sprint and then by priority, and `total` equals the list's length. A task naming a
 * sprint with no note is marked `unknown-sprint`. Counts and membership come from the tasks' own
 * `epic` field, never from any link list. Read-only; never throws.
 */
export default async function readEpics({
	reported,
	kanbanOverride,
	projectRoot,
}: {
	reported: ReportedLocation | null;
	kanbanOverride?: string;
	projectRoot: string;
}): Promise<EpicsResult> {
	const opened = await openSprintBoard({ reported, kanbanOverride, projectRoot });
	if (opened.state !== "sprint") return opened;

	const { boardFolder, sessionKanban } = opened;
	const [read, notes, sprints] = await Promise.all([
		readAllTasks({ boardFolder, sessionKanban }),
		readEpicNotes({ boardFolder }),
		readSprints({ boardFolder }),
	]);

	const tasks = markUnknownSprint({ tasks: read, sprints });
	const { epics, unknownEpic } = buildEpicEntries({ notes, tasks });

	return {
		state: "available",
		kanbanTag: opened.kanbanTag,
		epics: orderEpics({ epics, tasks, sprints }).map(({ epic }) => ({
			...epic,
			tasks: sortEpicTasks({ tasks: tasks.filter((task) => task.state === "readable" && task.epic === epic.slug), sprints }),
		})),
		unknownEpic,
	};
}
