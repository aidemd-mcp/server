import type { BoardUnavailable, KanbanNotSetUp } from "@/types/index.js";
import type { NoticeModel } from "@/observer/page/types/index.js";
import buildUnavailable from "@/observer/page/SessionView/buildBoardModel/buildUnavailable/index.js";

/** What a roadmap read says when the project has no roadmap note. */
type NoRoadmap = { state: "no-roadmap"; kanbanTag: string; detail: string };

/**
 * The notice a planning view shows in place of its list when the read did not give one. A board
 * still in the old layout (`not-set-up`) is a calm notice carrying the reader's migrate hint; a
 * project with no roadmap is calm, with the reader's detail as its meta line; an unavailable board
 * reuses the board's own wording (`buildUnavailable`), so both areas say the same thing, with
 * `readAt` (the ISO time of the read) for the error notice's last-try line.
 */
export default function buildPlanningNotice({ result, readAt }: { result: KanbanNotSetUp | BoardUnavailable | NoRoadmap; readAt: string }): NoticeModel {
	if (result.state === "not-set-up") return { tone: "calm", icon: "folder-off", heading: "Sprints not set up", text: result.hint, meta: null };
	if (result.state === "no-roadmap") {
		return {
			tone: "calm",
			icon: "folder-off",
			heading: "No roadmap yet",
			text: "This project has no roadmap. The kanban agent writes it when epics or tasks are ranked.",
			meta: result.detail,
		};
	}
	const { tone, heading, text, meta } = buildUnavailable({ board: result, readAt });
	return { tone, icon: tone === "err" ? "cloud-off" : "folder-off", heading, text, meta };
}
