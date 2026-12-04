import type { TelemetryView } from "@/observer/types/index.js";
import type { ApiResult } from "@/observer/page/types/index.js";
import requestJson from "@/observer/page/api/requestJson/index.js";

/** POST /api/telemetry/setting/<value> — sets the user's telemetry choice; the observer answers 409 with the deciding switch as details when CI or an environment switch forces it off. */
export default function setTelemetry({ token, value }: { token: string; value: "on" | "off" }): Promise<ApiResult<TelemetryView>> {
	return requestJson({ path: `/api/telemetry/setting/${value}`, token, method: "POST" });
}
