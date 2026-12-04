import decide from "@/service/telemetry/consent/decide/index.js";
import noticeText from "@/service/telemetry/consent/noticeText/index.js";
import readSetting from "@/service/telemetry/consent/readSetting/index.js";
import type { TelemetryView } from "../../types/index.js";

/**
 * Builds the telemetry state the observer serves. The observer has no terminal, so it asks
 * `decide` as an interactive caller: its gate is the recorded notice. Reads the per-user setting
 * and the observer's own environment; writes nothing.
 */
export default async function buildTelemetryView(): Promise<TelemetryView> {
	const { allowed, decidedBy } = await decide({ interactive: true });
	const setting = await readSetting();

	return {
		allowed,
		decidedBy,
		enabled: setting.enabled,
		disabledBy: setting.disabledBy,
		noticeShown: setting.noticeShownAt !== null,
		noticeText,
	};
}
