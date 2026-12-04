import claimDay from "@/service/telemetry/consent/claimDay/index.js";
import decide from "@/service/telemetry/consent/decide/index.js";
import readSetting from "@/service/telemetry/consent/readSetting/index.js";
import isEmptyDay from "@/service/telemetry/sendPing/isEmptyDay/index.js";
import listDueDays from "@/service/telemetry/sendPing/listDueDays/index.js";
import postPing from "@/service/telemetry/sendPing/postPing/index.js";
import type { ComposePing, DecidedBy, SendReport } from "@/service/telemetry/types/index.js";

/** The switches that make a day permanently unsent: claimed so a later run never back-fills it (brief commitment 10a). */
const CLAIMING_STOPS: DecidedBy[] = ["do-not-track", "aidemd-disabled", "ci", "setting-off"];

/**
 * The daily send (brief commitments 10 and 23): lists the finished days still
 * due, then handles them serially, oldest first, one day at a time. Consent is
 * asked before every day, catch-up days included; the day is claimed before it
 * is posted and only a call that advanced the claim posts (a day another process
 * already claimed is skipped silently), so a claimed day never goes twice, and a failed post is dropped,
 * never retried on a later run. `compose` is handed in by the observer so
 * telemetry never imports the event readers.
 *
 * Stops early, claiming nothing, when consent says no for a reason that may
 * pass (`notice-not-shown`, `notice-this-run`, `non-interactive`), when there is
 * no install id, or when `compose` rejects (`compose-failed`). A rejected claim
 * stops with `claim-failed` and posts nothing.
 *
 * Never rejects; the report says what happened.
 */
export default async function sendPing({
	today,
	interactive,
	compose,
	post = postPing,
}: {
	today: string;
	interactive: boolean;
	compose: ComposePing;
	post?: typeof postPing;
}): Promise<SendReport> {
	const report: SendReport = { days: [], stoppedBy: null };

	// 1. The days still due after the persisted bounds.
	const initial = await readSetting();
	const dueDays = listDueDays({
		today,
		lastHandledDay: initial.lastHandledDay,
		enabledSince: initial.enabledSince,
	});

	for (const day of dueDays) {
		// 2. Re-check the bounds: a turn-on mid-loop re-stamps enabledSince, a claim moves lastHandledDay.
		const current = await readSetting();
		const stillDue = listDueDays({
			today,
			lastHandledDay: current.lastHandledDay,
			enabledSince: current.enabledSince,
		});
		if (!stillDue.includes(day)) continue;

		// 3. Ask consent for this day.
		const decision = await decide({ interactive });
		if (!decision.allowed) {
			if (!CLAIMING_STOPS.includes(decision.decidedBy)) {
				report.stoppedBy = decision.decidedBy;
				return report;
			}
			try {
				await claimDay({ day });
			} catch {
				report.stoppedBy = "claim-failed";
				return report;
			}
			report.days.push({ day, outcome: "switched-off" });
			continue;
		}

		// 4. No install id means the notice was never recorded: nothing to send as.
		if (current.installId === null) {
			report.stoppedBy = "notice-not-shown";
			return report;
		}

		// 5. Compose the day's payload; a failed compose claims nothing.
		let payload;
		try {
			payload = await compose({ day, installId: current.installId });
		} catch {
			report.stoppedBy = "compose-failed";
			return report;
		}

		// 6. An empty day is claimed and not posted.
		if (isEmptyDay(payload)) {
			try {
				await claimDay({ day });
			} catch {
				report.stoppedBy = "claim-failed";
				return report;
			}
			report.days.push({ day, outcome: "empty" });
			continue;
		}

		// 7. Claim before posting, so a takeover or crash mid-request cannot send the day twice.
		//    Post only when this call advanced the claim; a day another process claimed is skipped silently.
		let won;
		try {
			won = await claimDay({ day });
		} catch {
			report.stoppedBy = "claim-failed";
			return report;
		}
		if (!won.claimed) continue;

		// 8. Post once (one retry inside); a failure leaves the day claimed and dropped.
		const result = await post({ payload });
		report.days.push({ day, outcome: result.error === undefined ? "sent" : "failed" });
	}

	return report;
}
