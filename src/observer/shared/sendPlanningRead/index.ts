import boardUnavailable from "@/service/observer/kanban/shared/boardUnavailable/index.js";
import type { ReportedLocation } from "@/service/observer/kanban/types/index.js";
import type { ServerResponse } from "node:http";
import type { ObserverContext } from "../../types/index.js";
import findProject from "../findProject/index.js";
import pickKanbanOverride from "../pickKanbanOverride/index.js";
import pickReportedLocation from "../pickReportedLocation/index.js";
import sendJson from "../sendJson/index.js";

/**
 * The shared body of the four planning routes (backlog, epics, roadmap, one sprint): resolves the
 * project (404 for an unknown project or one with no reported root), then runs the kanban read it is
 * given and sends whatever it answers as 200 `{ data }`. `unavailable`, and a sprint's `not-found`
 * and `refused`, are answers the view renders in place, not request errors; a read that throws
 * becomes a `board-read-failed` unavailable answer.
 */
export default async function sendPlanningRead<Result>({
	res,
	params,
	ctx,
	read,
}: {
	res: ServerResponse;
	params: Record<string, string>;
	ctx: ObserverContext;
	read: (input: { reported: ReportedLocation | null; kanbanOverride?: string; projectRoot: string }) => Promise<Result>;
}): Promise<void> {
	const project = findProject({ ctx, projectKey: params.project });
	if (project.kind === "missing") {
		sendJson({ res, status: 404, body: { error: { message: "No such project." } } });
		return;
	}
	if (project.projectRoot === null) {
		sendJson({
			res,
			status: 404,
			body: { error: { message: "No session of this project reported its project root, so its board cannot be read." } },
		});
		return;
	}

	try {
		const result = await read({
			reported: pickReportedLocation({ sessions: project.sessions }),
			kanbanOverride: pickKanbanOverride({ ctx, projectKey: project.projectKey }),
			projectRoot: project.projectRoot,
		});
		sendJson({ res, status: 200, body: { data: result } });
	} catch (error) {
		const detail = error instanceof Error ? error.message : String(error);
		sendJson({ res, status: 200, body: { data: boardUnavailable({ reason: "board-read-failed", detail }) } });
	}
}
