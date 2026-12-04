import type { TelemetryStateModel } from "@/observer/page/types/index.js";
import type { TelemetryView } from "@/observer/types/index.js";

const SWITCH_NAMES = { "do-not-track": "DO_NOT_TRACK", "aidemd-disabled": "AIDEMD_TELEMETRY_DISABLED" } as const;

const NOTICE_FIRST = "Read the notice first";

/** Why telemetry is off for each deciding row, as the state line words it after `Telemetry: off — `. */
function describeReason(view: TelemetryView): string {
	switch (view.decidedBy) {
		case "do-not-track":
		case "aidemd-disabled":
			return `${SWITCH_NAMES[view.decidedBy]} is set for the observer`;
		case "ci":
			return "CI";
		case "non-interactive":
			return "not an interactive session";
		case "notice-not-shown":
			return "notice not acknowledged yet";
		case "notice-this-run":
			return "starts tomorrow (UTC)";
		case "setting-off": {
			const by = view.disabledBy === "do-not-track" || view.disabledBy === "aidemd-disabled" ? ` by ${SWITCH_NAMES[view.disabledBy]}` : "";
			return `turned off${by}`;
		}
		case "setting-on":
			return "turned off";
	}
}

/**
 * The control's wording for an observer telemetry view: `Telemetry: on` when the observer may send,
 * otherwise `Telemetry: off — <reason>` for the deciding row. The switch shows the persisted choice
 * and is disabled when CI or an environment switch forces the answer, with the reason naming which
 * one, and otherwise until the notice is acknowledged ("Read the notice first"; brief commitment 20),
 * so Got it is the only way to enable it.
 */
export default function describeTelemetryState(view: TelemetryView): TelemetryStateModel {
	const line = view.allowed ? "Telemetry: on" : `Telemetry: off — ${describeReason(view)}`;
	const toggle = view.enabled ? "on" : "off";
	switch (view.decidedBy) {
		case "ci":
			return { line, toggle, toggleDisabled: true, disabledReason: "Switch disabled: CI is detected" };
		case "do-not-track":
		case "aidemd-disabled":
			return { line, toggle, toggleDisabled: true, disabledReason: `Switch disabled: ${SWITCH_NAMES[view.decidedBy]} is set for the observer` };
		default:
			if (!view.noticeShown) return { line, toggle, toggleDisabled: true, disabledReason: NOTICE_FIRST };
			return { line, toggle, toggleDisabled: false, disabledReason: null };
	}
}
