import { join } from "node:path";
import { readFile } from "node:fs/promises";
import openSprintBoard from "@/service/observer/kanban/shared/openSprintBoard/index.js";
import readAllTasks from "@/service/observer/kanban/shared/readAllTasks/index.js";
import readEpicNotes from "@/service/observer/kanban/shared/readEpicNotes/index.js";
import buildEpicEntries from "@/service/observer/kanban/shared/buildEpicEntries/index.js";
import parseRoadmap from "@/service/observer/kanban/shared/parseRoadmap/index.js";
import type { EpicsResult, ReportedLocation } from "@/service/observer/kanban/types/index.js";

/** The roadmap's epic slugs in section order; `[]` when `roadmap.md` is missing or cannot be read. */
async function readRoadmapOrder({ boardFolder }: { boardFolder: string }): Promise<string[]> {
	try {
		const markdown = await readFile(join(boardFolder, "roadmap.md"), "utf-8");
		return parseRoadmap(markdown).sections.map((section) => section.epicSlug);
	} catch {
		return [];
	}
}

/**
 * Reads the project's epics with derived done counts, on request. Opens the sprint board (an
 * unavailable board passes through, a legacy board answers `not-set-up`), reads every task folder
 * and the epic notes, and orders epics as the roadmap does when `roadmap.md` reads (otherwise by
 * slug). Counts come from the tasks' own `epic` field, never from any link list. Read-only; never throws.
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
	const [tasks, notes, order] = await Promise.all([
		readAllTasks({ boardFolder, sessionKanban }),
		readEpicNotes({ boardFolder }),
		readRoadmapOrder({ boardFolder }),
	]);

	return { state: "available", kanbanTag: opened.kanbanTag, ...buildEpicEntries({ notes, tasks, order }) };
}
