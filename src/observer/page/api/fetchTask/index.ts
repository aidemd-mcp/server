import type { ApiResult, TaskNote } from "@/observer/page/types/index.js";
import projectPath from "@/observer/page/api/projectPath/index.js";
import requestJson from "@/observer/page/api/requestJson/index.js";

/** GET /api/projects/<key>/task/<slug> — one kanban task's note, parsed fields and the references that name no task. */
export default function fetchTask({
	token,
	projectKey,
	slug,
}: {
	token: string;
	projectKey: string;
	slug: string;
}): Promise<ApiResult<TaskNote>> {
	return requestJson({
		path: projectPath({ projectKey, rest: `task/${encodeURIComponent(slug)}` }),
		token,
	});
}
