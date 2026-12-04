import decide from "@/service/telemetry/consent/decide/index.js";
import turnOff from "@/service/telemetry/consent/turnOff/index.js";
import turnOn from "@/service/telemetry/consent/turnOn/index.js";
import buildTelemetryView from "../../shared/buildTelemetryView/index.js";
import describeRefusedSwitch from "../../shared/describeRefusedSwitch/index.js";
import sendJson from "../../shared/sendJson/index.js";
import type { RouteInput } from "../../types/index.js";

/**
 * POST /api/telemetry/setting/:value — the on/off toggle: `on` turns telemetry on (refused with 409
 * naming the switch when one is set in the observer's own environment, and with 409 "Read the notice
 * first." while the notice is unrecorded, so only Got it ever records it here), `off` turns it off, any
 * other value is 404. Changes only the per-user setting; nothing held changes, so nothing is
 * broadcast. A throw propagates to handleRequest's 500.
 */
export default async function postTelemetrySetting({ res, params }: RouteInput): Promise<void> {
	const { value } = params;

	if (value === "on") {
		const decision = await decide({ interactive: true });
		if (decision.decidedBy === "notice-not-shown") {
			sendJson({ res, status: 409, body: { error: { message: "Read the notice first.", details: "notice-not-shown" } } });
			return;
		}
		const result = await turnOn({ interactive: true });
		if (result.outcome === "refused") {
			sendJson({ res, status: 409, body: { error: { message: describeRefusedSwitch({ decidedBy: result.decidedBy }), details: result.decidedBy } } });
			return;
		}
	} else if (value === "off") {
		await turnOff();
	} else {
		sendJson({ res, status: 404, body: { error: { message: "No such telemetry setting." } } });
		return;
	}

	sendJson({ res, status: 200, body: { data: await buildTelemetryView() } });
}
