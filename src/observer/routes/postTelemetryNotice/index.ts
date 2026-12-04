import recordNoticeShown from "@/service/telemetry/consent/recordNoticeShown/index.js";
import buildTelemetryView from "../../shared/buildTelemetryView/index.js";
import describeRefusedSwitch from "../../shared/describeRefusedSwitch/index.js";
import sendJson from "../../shared/sendJson/index.js";
import type { RouteInput } from "../../types/index.js";

/**
 * POST /api/telemetry/notice — the user's Got it: records the notice as shown in the per-user
 * setting and nothing else. A switch set in the observer's own environment refuses it with 409
 * naming the switch; recorded or already shown answers 200 with the fresh view. Nothing held
 * changes, so nothing is broadcast. A throw propagates to handleRequest's 500.
 */
export default async function postTelemetryNotice({ res }: RouteInput): Promise<void> {
	const result = await recordNoticeShown({ interactive: true });

	if (result.outcome === "refused") {
		sendJson({ res, status: 409, body: { error: { message: describeRefusedSwitch({ decidedBy: result.decidedBy }), details: result.decidedBy } } });
		return;
	}

	sendJson({ res, status: 200, body: { data: await buildTelemetryView() } });
}
