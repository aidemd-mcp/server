import type { TelemetrySetting } from "@/service/telemetry/types/index.js";

/**
 * The setting with the notice recorded: `noticeShownAt` set to `now`, an install
 * id drawn when none exists, and, only when no off is persisted
 * (`disabledBy === null`), telemetry enabled from `today`. A persisted off is
 * left in place: acknowledging the notice is not turning telemetry on (brief
 * commitment 5). The caller has already established the notice was not shown.
 */
export default function applyNotice({
	current,
	now,
	today,
}: {
	current: TelemetrySetting;
	now: Date;
	today: string;
}): TelemetrySetting {
	const recorded: TelemetrySetting = {
		...current,
		noticeShownAt: now.toISOString(),
		installId: current.installId ?? crypto.randomUUID(),
	};
	if (current.disabledBy !== null) return recorded;
	return { ...recorded, enabled: true, enabledSince: today };
}
