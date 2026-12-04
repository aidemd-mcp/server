import persistOffSwitch from "@/service/telemetry/consent/persistOffSwitch/index.js";
import readSetting from "@/service/telemetry/consent/readSetting/index.js";
import composePing from "@/service/observer/composePing/index.js";
import sendPing from "@/service/telemetry/sendPing/index.js";
import prune from "@/service/telemetry/recordToolCall/prune/index.js";
import format from "@/util/utcDate/format/index.js";

/**
 * One pass of the observer's daily usage send (brief commitments 15 and 23):
 * persists an env off switch the observer sees, sends every finished day still
 * due (the observer has no terminal, so consent is asked as interactive and
 * rests on the recorded notice), then prunes the tally days that are done
 * with. Runs in the background and never rejects or writes to stdout or
 * stderr: a failed pass waits for the next hourly one.
 */
export default async function runUsagePass({ now = new Date() }: { now?: Date } = {}): Promise<void> {
	try {
		// 1. An off switch in this environment is written to the setting first.
		await persistOffSwitch();

		// 2. The UTC day the pass runs on: every earlier day is finished.
		const today = format({ at: now });

		// 3. Send every finished day still due.
		await sendPing({ today, interactive: true, compose: composePing });

		// 4. Re-read the setting: the send moved the last handled day, and prune keys off it.
		const { lastHandledDay } = await readSetting();

		// 5. Drop the tally days that were handled or expired.
		await prune({ today, lastHandledDay });
	} catch {
		// A background pass must never surface: the next hourly pass tries again.
	}
}
