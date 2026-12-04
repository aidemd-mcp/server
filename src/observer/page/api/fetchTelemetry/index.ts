import type { TelemetryView } from "@/observer/types/index.js";
import type { ApiResult } from "@/observer/page/types/index.js";
import requestJson from "@/observer/page/api/requestJson/index.js";

/** GET /api/telemetry — the observer's current telemetry state, the one notice text and whether the notice was acknowledged. */
export default function fetchTelemetry({ token }: { token: string }): Promise<ApiResult<TelemetryView>> {
	return requestJson({ path: "/api/telemetry", token });
}
