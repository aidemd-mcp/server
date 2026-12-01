import locateBoard from "@/service/observer/kanban/shared/locateBoard/index.js";
import readSessionKanban from "@/service/observer/kanban/shared/readSessionKanban/index.js";
import type { BoardUnavailable, OpenedSprintBoard, ReportedLocation } from "@/service/observer/kanban/types/index.js";

/**
 * The start every planning read (backlog, epics, roadmap) shares: locates the project's board and
 * reads the session record's Kanban section. An unavailable board passes through unchanged; a
 * located board comes back with its folder, tag and that section. Never throws; never writes.
 */
export default async function openSprintBoard({
	reported,
	kanbanOverride,
	projectRoot,
}: {
	reported: ReportedLocation | null;
	kanbanOverride?: string;
	projectRoot: string;
}): Promise<OpenedSprintBoard | BoardUnavailable> {
	const located = await locateBoard({ projectRoot, reported, kanbanOverride });
	if (located.state === "unavailable") return located;

	return {
		state: "sprint",
		boardFolder: located.boardFolder,
		kanbanTag: located.kanbanTag,
		sessionKanban: await readSessionKanban({ projectRoot }),
	};
}
