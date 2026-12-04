import applyNotice from "@/service/telemetry/consent/shared/applyNotice/index.js";
import findBlockingSwitch from "@/service/telemetry/consent/shared/findBlockingSwitch/index.js";
import noticeFlag from "@/service/telemetry/consent/shared/noticeFlag/index.js";
import updateSetting from "@/service/telemetry/consent/shared/updateSetting/index.js";
import format from "@/util/utcDate/format/index.js";
import type { NoticeOutcome } from "@/service/telemetry/types/index.js";

/**
 * Records that a human was shown the notice (brief commitment 5). Refused,
 * with nothing written, when rows 1-4 of the send decision say no. Otherwise,
 * the first time only: stamps `noticeShownAt`, draws the random install id,
 * enables telemetry from today unless an off is already persisted, and marks
 * this process's notice flag so it answers `notice-this-run` for the rest of
 * the UTC day. Already shown: no write.
 */
export default async function recordNoticeShown({
	interactive,
	now = new Date(),
	env = process.env,
}: {
	interactive: boolean;
	now?: Date;
	env?: NodeJS.ProcessEnv;
}): Promise<NoticeOutcome> {
	const blocking = findBlockingSwitch({ interactive, env });
	if (blocking !== null) return { outcome: "refused", decidedBy: blocking };

	const today = format({ at: now });
	let recorded = false;
	await updateSetting({
		change: (current) => {
			if (current.noticeShownAt !== null) return null;
			recorded = true;
			return applyNotice({ current, now, today });
		},
	});

	if (!recorded) return { outcome: "already-shown" };
	noticeFlag.mark(today);
	return { outcome: "recorded" };
}
