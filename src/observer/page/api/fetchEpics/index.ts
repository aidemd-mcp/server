import type { EpicsResult } from "@/types/index.js";
import type { ApiResult } from "@/observer/page/types/index.js";
import projectPath from "@/observer/page/api/projectPath/index.js";
import requestJson from "@/observer/page/api/requestJson/index.js";

/** GET /api/projects/<key>/epics — the project's epics in whatever state the observer found it. */
export default function fetchEpics({ token, projectKey }: { token: string; projectKey: string }): Promise<ApiResult<EpicsResult>> {
	return requestJson({ path: projectPath({ projectKey, rest: "epics" }), token });
}
