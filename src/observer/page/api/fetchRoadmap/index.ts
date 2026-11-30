import type { RoadmapResult } from "@/types/index.js";
import type { ApiResult } from "@/observer/page/types/index.js";
import projectPath from "@/observer/page/api/projectPath/index.js";
import requestJson from "@/observer/page/api/requestJson/index.js";

/** GET /api/projects/<key>/roadmap — the project's roadmap in whatever state the observer found it. */
export default function fetchRoadmap({ token, projectKey }: { token: string; projectKey: string }): Promise<ApiResult<RoadmapResult>> {
	return requestJson({ path: projectPath({ projectKey, rest: "roadmap" }), token });
}
