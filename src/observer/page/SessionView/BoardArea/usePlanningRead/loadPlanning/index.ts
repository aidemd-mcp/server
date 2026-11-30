import type { ApiResult, BoardView, PlanningData } from "@/observer/page/types/index.js";
import fetchBacklog from "@/observer/page/api/fetchBacklog/index.js";
import fetchEpics from "@/observer/page/api/fetchEpics/index.js";
import fetchRoadmap from "@/observer/page/api/fetchRoadmap/index.js";

/** Reads the planning view's data from its route; `board` has none, so it answers as a failed read the hook never asks for. */
export default function loadPlanning({ view, token, projectKey }: { view: BoardView; token: string; projectKey: string }): Promise<ApiResult<PlanningData>> {
	if (view === "backlog") return fetchBacklog({ token, projectKey });
	if (view === "epics") return fetchEpics({ token, projectKey });
	if (view === "roadmap") return fetchRoadmap({ token, projectKey });
	return Promise.resolve({ ok: false, status: 0, message: "The board has no planning read." });
}
