import decide from "@/service/telemetry/consent/decide/index.js";
import readSetting from "@/service/telemetry/consent/readSetting/index.js";
import noticeText from "@/service/telemetry/consent/noticeText/index.js";
import format from "@/util/utcDate/format/index.js";
import describeSwitch from "@/cli/telemetry/describeSwitch/index.js";
import findNextPayload from "./findNextPayload/index.js";

const TURNED_OFF_BY = {
	user: "you",
	"do-not-track": "DO_NOT_TRACK",
	"aidemd-disabled": "AIDEMD_TELEMETRY_DISABLED",
} as const;

/**
 * `aidemd-mcp telemetry status`: says whether telemetry would send and which
 * switch decided it, then shows the exact payload the next ping would carry,
 * even when the answer is no. Writes nothing to disk (the off an env switch
 * forces is persisted earlier, by the orchestrator) and sends nothing.
 *
 * @param interactive Whether stdout is a terminal.
 * @param write Line writer for stdout.
 * @param now The current time; its UTC date is "today".
 */
export default async function showStatus({
	interactive,
	write,
	now,
}: {
	interactive: boolean;
	write: (line: string) => void;
	now: Date;
}): Promise<number> {
	// 1. Read the decision and the setting; nothing here writes.
	const decision = await decide({ interactive, now });
	const setting = await readSetting();
	const today = format({ at: now });

	// 2. Say what would happen and why.
	write(noticeText);
	write("");
	write(`Would send: ${decision.allowed ? "yes" : "no"} (${describeSwitch(decision.decidedBy)})`);
	if (!setting.enabled && setting.disabledBy !== null) {
		write(`Turned off by: ${TURNED_OFF_BY[setting.disabledBy]}`);
	}
	write(setting.installId === null ? "Install id: none yet" : `Install id: ${setting.installId}`);

	// 3. Show the payload the next ping would carry, or say none is waiting.
	const next = await findNextPayload({ today, setting });
	if (next === null) {
		write(`No finished day is waiting; the next is today (${today}, UTC) once it ends.`);
	} else {
		write(`Next ping, for ${next.day}:`);
		write(JSON.stringify(next.payload, null, 2));
	}
	return 0;
}
