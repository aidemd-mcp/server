import findForcedOff from "@/service/telemetry/consent/shared/findForcedOff/index.js";
import updateSetting from "@/service/telemetry/consent/shared/updateSetting/index.js";

/**
 * Writes down an off switch seen in this process's environment (brief
 * commitment 21): when `DO_NOT_TRACK` or `AIDEMD_TELEMETRY_DISABLED` is set,
 * the setting becomes `enabled: false` with `disabledBy` naming the switch
 * (`DO_NOT_TRACK` wins when both are set), so a process that never sees the
 * switch, such as an observer an editor spawned, still reads off. Writes even
 * when the notice was never shown, and writes nothing when the setting
 * already says exactly that. Only a human's `turnOn` clears it.
 *
 * Never rejects: a write that fails is swallowed, because a persisted off is
 * best effort and must never fail the server, the observer or a command.
 */
export default async function persistOffSwitch({ env = process.env }: { env?: NodeJS.ProcessEnv } = {}): Promise<void> {
	try {
		const switchName = findForcedOff(env);
		if (switchName === null) return;

		await updateSetting({
			change: (current) => {
				if (!current.enabled && current.disabledBy === switchName) return null;
				return { ...current, enabled: false, disabledBy: switchName };
			},
		});
	} catch {
		// Best effort by contract (commitment 21): a failed persisted off never surfaces.
	}
}
