import type { TelemetryView } from "@/observer/types/index.js";
import type { ApiResult } from "@/observer/page/types/index.js";
import requestJson from "@/observer/page/api/requestJson/index.js";

/** POST /api/telemetry/notice — records that the user clicked Got it; only that click may call it, never rendering the notice. */
export default function recordTelemetryNotice({ token }: { token: string }): Promise<ApiResult<TelemetryView>> {
	return requestJson({ path: "/api/telemetry/notice", token, method: "POST" });
}
