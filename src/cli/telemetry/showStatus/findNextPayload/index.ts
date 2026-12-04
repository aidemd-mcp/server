import composePing from "@/service/observer/composePing/index.js";
import listDueDays from "@/service/telemetry/sendPing/listDueDays/index.js";
import isEmptyDay from "@/service/telemetry/sendPing/isEmptyDay/index.js";
import type { TelemetrySetting, UsagePayload } from "@/service/telemetry/types/index.js";

/**
 * Finds the payload the next ping would carry: walks the due days oldest
 * first and returns the first whose payload is not empty. The sender claims an
 * empty day without posting (brief commitment 10 d), so an empty day's zeros
 * are never what would be sent. Returns null when no due day has anything to
 * send. Composes through the same `composePing` the observer sends with; calls
 * no consent write and no prune (brief commitment 18).
 *
 * @param today The current UTC date, `YYYY-MM-DD`.
 * @param setting The per-user setting, which bounds the due days and carries the install id (null until one exists).
 */
export default async function findNextPayload({
	today,
	setting,
}: {
	today: string;
	setting: TelemetrySetting;
}): Promise<{ day: string; payload: UsagePayload<string | null> } | null> {
	const days = listDueDays({
		today,
		lastHandledDay: setting.lastHandledDay,
		enabledSince: setting.enabledSince,
	});

	for (const day of days) {
		const payload = await composePing({ day, installId: setting.installId });
		if (!isEmptyDay(payload)) return { day, payload };
	}
	return null;
}
