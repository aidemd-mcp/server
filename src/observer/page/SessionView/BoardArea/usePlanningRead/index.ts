import type { BoardView, PlanningState } from "@/observer/page/types/index.js";
import useLiveRead from "@/observer/page/SessionView/shared/useLiveRead/index.js";
import loadPlanning from "./loadPlanning/index.js";

/**
 * Reads the selected planning view (backlog, epics or roadmap) when it opens, then again each time
 * `statusAt` (the status frame's `generatedAt`) moves, through `useLiveRead`: at most one start every
 * 2 000 ms with one trailing read, the last data kept while re-reading and after a failure. The board
 * reads nothing (`idle`).
 */
export default function usePlanningRead({
	view,
	token,
	projectKey,
	statusAt,
}: {
	view: BoardView;
	token: string;
	projectKey: string;
	statusAt: string | null;
}): PlanningState {
	return useLiveRead({
		key: view === "board" ? null : `${view}|${token}|${projectKey}`,
		load: () => loadPlanning({ view, token, projectKey }),
		refreshAt: statusAt,
	});
}
