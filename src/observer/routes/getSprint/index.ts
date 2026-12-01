import readSprint from "@/service/observer/kanban/sprint/read/index.js";
import sendPlanningRead from "../../shared/sendPlanningRead/index.js";
import type { RouteInput } from "../../types/index.js";

/**
 * GET /api/projects/:project/sprint/:name — one sprint's tasks, grouped by epic, with their blockers, from the board its brain config locates. Answers 200 with the read's result: `unavailable`, `not-found` and `refused` are answers the page shows in place, not request errors.
 */
export default async function getSprint({ res, params, ctx }: RouteInput): Promise<void> {
	await sendPlanningRead({
		res,
		params,
		ctx,
		read: (input) => readSprint({ ...input, name: params.name }),
	});
}
