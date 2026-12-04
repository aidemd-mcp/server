import decide from "@/service/telemetry/consent/decide/index.js";
import readSetting from "@/service/telemetry/consent/readSetting/index.js";
import recordNoticeShown from "@/service/telemetry/consent/recordNoticeShown/index.js";
import noticeText from "@/service/telemetry/consent/noticeText/index.js";

/**
 * Prints the usage-telemetry notice at the end of init and records it as shown
 * (brief commitment 17). Prints and records nothing when the send decision is
 * stopped by an env switch, CI or a non-interactive run, or when the notice was
 * already shown on this machine. It only informs: it never sends and never turns
 * telemetry on itself beyond what `recordNoticeShown` does. The text is written
 * first and recorded after, so a notice is never recorded that was not printed.
 * Best effort (brief commitment 17): telemetry never fails an install, so any
 * rejection from the consent calls (an unwritable per-user folder, a failed
 * temp write or rename) is swallowed here and the caller's result is unchanged.
 *
 * @param write - Line-writer init prints through.
 * @param interactive - Whether init runs in a terminal a human reads.
 */
export default async function showTelemetryNotice({
	write,
	interactive,
}: {
	write: (line: string) => void;
	interactive: boolean;
}): Promise<void> {
	try {
		const { decidedBy } = await decide({ interactive });
		if (decidedBy === "do-not-track" || decidedBy === "aidemd-disabled" || decidedBy === "ci" || decidedBy === "non-interactive") {
			return;
		}

		const setting = await readSetting();
		if (setting.noticeShownAt !== null) return;

		write("");
		write(noticeText);
		await recordNoticeShown({ interactive });
	} catch {
		// Telemetry is an add-on to a finished install: a failed consent read or
		// write must not change init's result or exit code.
	}
}
