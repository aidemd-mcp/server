import openSprintBoard from "@/service/observer/kanban/shared/openSprintBoard/index.js";
import readAllTasks from "@/service/observer/kanban/shared/readAllTasks/index.js";
import readEpicNotes from "@/service/observer/kanban/shared/readEpicNotes/index.js";
import readSprints from "@/service/observer/kanban/shared/readSprints/index.js";
import buildEpicEntries from "@/service/observer/kanban/shared/buildEpicEntries/index.js";
import buildRoadmap from "@/service/observer/kanban/roadmap/read/buildRoadmap/index.js";
import type { RoadmapResult, ReportedLocation } from "@/service/observer/kanban/types/index.js";

/**
 * Reads the project's roadmap, on request, derived from the board alone. Opens the board (an
 * unavailable board passes through), then reads every task, the epic notes and the sprint notes in
 * parallel. Each epic note gets a row of its span and the sprints its tasks name, counted per epic;
 * tasks with no epic count under no epic; the dated sprints form the time axis. Membership comes
 * from the tasks' own `epic` and `sprint` fields; no link list or `roadmap.md` is read. The answer
 * carries no task. Read-only; never throws.
 */
export default async function readRoadmap({
	reported,
	kanbanOverride,
	projectRoot,
}: {
	reported: ReportedLocation | null;
	kanbanOverride?: string;
	projectRoot: string;
}): Promise<RoadmapResult> {
	const opened = await openSprintBoard({ reported, kanbanOverride, projectRoot });
	if (opened.state !== "sprint") return opened;

	const { boardFolder, kanbanTag, sessionKanban } = opened;
	const [tasks, notes, sprints] = await Promise.all([
		readAllTasks({ boardFolder, sessionKanban }),
		readEpicNotes({ boardFolder }),
		readSprints({ boardFolder }),
	]);
	const { epics } = buildEpicEntries({ notes, tasks });

	return { state: "available", kanbanTag, ...buildRoadmap({ tasks, sprints, epics }) };
}
