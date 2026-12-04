import isSwitchSet from "@/service/telemetry/consent/shared/isSwitchSet/index.js";
import type { DisabledBy } from "@/service/telemetry/types/index.js";

/** The env switch forcing telemetry off in this environment, `DO_NOT_TRACK` first, or null when none is set. */
export default function findForcedOff(env: NodeJS.ProcessEnv): Extract<DisabledBy, "do-not-track" | "aidemd-disabled"> | null {
	if (isSwitchSet(env.DO_NOT_TRACK)) return "do-not-track";
	if (isSwitchSet(env.AIDEMD_TELEMETRY_DISABLED)) return "aidemd-disabled";
	return null;
}
