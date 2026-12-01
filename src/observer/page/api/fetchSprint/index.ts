import type { SprintResult } from "@/types/index.js";
import type { ApiResult } from "@/observer/page/types/index.js";
import projectPath from "@/observer/page/api/projectPath/index.js";
import requestJson from "@/observer/page/api/requestJson/index.js";

/** GET /api/projects/<key>/sprint/<name> — one sprint's note and its tasks grouped by epic, in whatever state the observer found it. */
export default function fetchSprint({ token, projectKey, name }: { token: string; projectKey: string; name: string }): Promise<ApiResult<SprintResult>> {
	return requestJson({ path: projectPath({ projectKey, rest: `sprint/${encodeURIComponent(name)}` }), token });
}
