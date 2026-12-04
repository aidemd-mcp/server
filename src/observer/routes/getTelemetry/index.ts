import buildTelemetryView from "../../shared/buildTelemetryView/index.js";
import sendJson from "../../shared/sendJson/index.js";
import type { RouteInput } from "../../types/index.js";

/**
 * GET /api/telemetry — the per-user telemetry state: would it send, the deciding switch, on or off
 * and the notice. Reads only the per-user setting, never the held state, so it answers during the
 * replay. Writes nothing; a throw propagates to handleRequest's 500.
 */
export default async function getTelemetry({ res }: RouteInput): Promise<void> {
	sendJson({ res, status: 200, body: { data: await buildTelemetryView() } });
}
