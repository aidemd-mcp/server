import applyNotice from "@/service/telemetry/consent/shared/applyNotice/index.js";
import findBlockingSwitch from "@/service/telemetry/consent/shared/findBlockingSwitch/index.js";
import noticeFlag from "@/service/telemetry/consent/shared/noticeFlag/index.js";
import updateSetting from "@/service/telemetry/consent/shared/updateSetting/index.js";
import format from "@/util/utcDate/format/index.js";
import type { TurnOnOutcome } from "@/service/telemetry/types/index.js";

/**
 * A human turns telemetry on (brief commitment 5). Refused, naming the
 * deciding row and writing nothing, when rows 1-4 say no. Otherwise records
 * the notice when it was not yet shown, then, when the setting was off, sets
 * it on, clears `disabledBy` and re-stamps `enabledSince` to today, so no
 * earlier day is ever sent. Already on with the notice shown: no write. After
 * a write this process's notice flag is marked.
 */
export default async function turnOn({
	interactive,
	now = new Date(),
	env = process.env,
}: {
	interactive: boolean;
	now?: Date;
	env?: NodeJS.ProcessEnv;
}): Promise<TurnOnOutcome> {
	const blocking = findBlockingSwitch({ interactive, env });
	if (blocking !== null) return { outcome: "refused", decidedBy: blocking };

	const today = format({ at: now });
	let wrote = false;
	await updateSetting({
		change: (current) => {
			const noticed = current.noticeShownAt === null ? applyNotice({ current, now, today }) : current;
			if (noticed === current && current.enabled) return null;
			wrote = true;
			if (noticed.enabled) return noticed;
			return { ...noticed, enabled: true, disabledBy: null, enabledSince: today };
		},
	});

	if (!wrote) return { outcome: "already-on" };
	noticeFlag.mark(today);
	return { outcome: "turned-on" };
}
