import readRoadmap from "@/service/observer/kanban/roadmap/read/index.js";
import sendPlanningRead from "../../shared/sendPlanningRead/index.js";
import type { RouteInput } from "../../types/index.js";

/**
 * GET /api/projects/:project/roadmap — the project's ranked roadmap with task relations, from the board its brain config locates. Answers 200 with the read's result, `unavailable`, `not-set-up` and `no-roadmap` included.
 */
export default async function getRoadmap({ res, params, ctx }: RouteInput): Promise<void> {
	await sendPlanningRead({ res, params, ctx, read: readRoadmap });
}
