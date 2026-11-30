import type { BacklogResult } from "@/types/index.js";
import type { ApiResult } from "@/observer/page/types/index.js";
import projectPath from "@/observer/page/api/projectPath/index.js";
import requestJson from "@/observer/page/api/requestJson/index.js";

/** GET /api/projects/<key>/backlog — the project's backlog groups in whatever state the observer found it. */
export default function fetchBacklog({ token, projectKey }: { token: string; projectKey: string }): Promise<ApiResult<BacklogResult>> {
	return requestJson({ path: projectPath({ projectKey, rest: "backlog" }), token });
}
