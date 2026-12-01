import type { BoardUnavailable } from "@/types/index.js";
import type { NoticeModel } from "@/observer/page/types/index.js";
import buildUnavailable from "@/observer/page/SessionView/buildBoardModel/buildUnavailable/index.js";

/**
 * The notice a planning view shows in place of its list when the read did not give one: an
 * unavailable board reuses the board's own wording (`buildUnavailable`), so both areas say the same
 * thing, with `readAt` (the ISO time of the read) for the error notice's last-try line.
 */
export default function buildPlanningNotice({ result, readAt }: { result: BoardUnavailable; readAt: string }): NoticeModel {
	const { tone, heading, text, meta } = buildUnavailable({ board: result, readAt });
	return { tone, icon: tone === "err" ? "cloud-off" : "folder-off", heading, text, meta };
}
