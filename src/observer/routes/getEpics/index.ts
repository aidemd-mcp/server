import readEpics from "@/service/observer/kanban/epics/read/index.js";
import sendPlanningRead from "../../shared/sendPlanningRead/index.js";
import type { RouteInput } from "../../types/index.js";

/**
 * GET /api/projects/:project/epics — the project's epics with their done counts, from the board its brain config locates. Answers 200 with the read's result, `unavailable` and `not-set-up` included.
 */
export default async function getEpics({ res, params, ctx }: RouteInput): Promise<void> {
	await sendPlanningRead({ res, params, ctx, read: readEpics });
}
