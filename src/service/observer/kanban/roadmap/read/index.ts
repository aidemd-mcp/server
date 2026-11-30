import { join } from "node:path";
import { readFile } from "node:fs/promises";
import openSprintBoard from "@/service/observer/kanban/shared/openSprintBoard/index.js";
import readAllTasks from "@/service/observer/kanban/shared/readAllTasks/index.js";
import readEpicNotes from "@/service/observer/kanban/shared/readEpicNotes/index.js";
import buildEpicEntries from "@/service/observer/kanban/shared/buildEpicEntries/index.js";
import parseRoadmap from "@/service/observer/kanban/shared/parseRoadmap/index.js";
import deriveBlocks from "@/service/observer/kanban/roadmap/read/deriveBlocks/index.js";
import buildRoadmap from "@/service/observer/kanban/roadmap/read/buildRoadmap/index.js";
import type { RoadmapResult, ReportedLocation } from "@/service/observer/kanban/types/index.js";

/**
 * Reads the project's ranked roadmap, on request. Opens the sprint board (an unavailable board passes
 * through, a legacy board answers `not-set-up`), reads `roadmap.md` (missing or unreadable answers
 * `no-roadmap` with the reason), then every task and the epic notes. Entries come from the roadmap's
 * numbered links, counts and blocks from the tasks' own fields; no link list decides which epic or
 * sprint a task belongs to. Read-only; never throws.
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
	const path = join(boardFolder, "roadmap.md");
	let markdown: string;
	try {
		markdown = await readFile(path, "utf-8");
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code ?? "unknown";
		const detail = code === "ENOENT" ? `${boardFolder}/roadmap.md does not exist` : `roadmap.md cannot be read: ${code}`;
		return { state: "no-roadmap", kanbanTag, detail };
	}

	const [tasks, notes] = await Promise.all([readAllTasks({ boardFolder, sessionKanban }), readEpicNotes({ boardFolder })]);
	const parsed = parseRoadmap(markdown);
	const { epics } = buildEpicEntries({ notes, tasks, order: parsed.sections.map((section) => section.epicSlug) });

	return { state: "available", kanbanTag, ...buildRoadmap({ parsed, tasks, epics, blocks: deriveBlocks(tasks) }) };
}
