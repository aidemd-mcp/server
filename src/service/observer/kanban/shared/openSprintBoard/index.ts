import MIGRATE_HINT from "@/service/observer/kanban/shared/migrateHint/index.js";
import locateBoard from "@/service/observer/kanban/shared/locateBoard/index.js";
import detectLayout from "@/service/observer/kanban/shared/detectLayout/index.js";
import readSessionKanban from "@/service/observer/kanban/shared/readSessionKanban/index.js";
import type {
	BoardUnavailable,
	KanbanNotSetUp,
	OpenedSprintBoard,
	ReportedLocation,
} from "@/service/observer/kanban/types/index.js";

/**
 * The start every planning read (backlog, epics, roadmap) shares: locates the project's board, then
 * checks it is on the sprint layout. An unavailable board passes through unchanged; a legacy board
 * answers `not-set-up` with the migrate hint, because those views need sprints. A sprint board comes
 * back with its folder, tag and the session record's Kanban section. Never throws; never writes.
 */
export default async function openSprintBoard({
	reported,
	kanbanOverride,
	projectRoot,
}: {
	reported: ReportedLocation | null;
	kanbanOverride?: string;
	projectRoot: string;
}): Promise<OpenedSprintBoard | KanbanNotSetUp | BoardUnavailable> {
	const located = await locateBoard({ projectRoot, reported, kanbanOverride });
	if (located.state === "unavailable") return located;

	const layout = await detectLayout({ boardFolder: located.boardFolder });
	if (layout === "legacy") return { state: "not-set-up", hint: MIGRATE_HINT };

	return {
		state: "sprint",
		boardFolder: located.boardFolder,
		kanbanTag: located.kanbanTag,
		sessionKanban: await readSessionKanban({ projectRoot }),
	};
}
