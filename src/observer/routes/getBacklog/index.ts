import readBacklog from "@/service/observer/kanban/backlog/read/index.js";
import sendPlanningRead from "../../shared/sendPlanningRead/index.js";
import type { RouteInput } from "../../types/index.js";

/**
 * GET /api/projects/:project/backlog — the project's backlog grouped by planned sprint, from the board its brain config locates. Answers 200 with the read's result, `unavailable` and `not-set-up` included.
 */
export default async function getBacklog({ res, params, ctx }: RouteInput): Promise<void> {
	await sendPlanningRead({ res, params, ctx, read: readBacklog });
}
